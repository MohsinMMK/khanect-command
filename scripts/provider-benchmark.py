#!/usr/bin/env python3
"""CPU-safe provider benchmark helper for local/private runtime validation."""
from __future__ import annotations

import argparse
import json
import multiprocessing as mp
import os
import platform
import queue
try:
    import resource
except ModuleNotFoundError:  # pragma: no cover - Windows fallback
    resource = None  # type: ignore[assignment]
import sys
import tempfile
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
import wave
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


DEFAULT_TIMEOUT = 30
DEFAULT_OLLAMA_URL = "http://ollama:11434"
DEFAULT_SEARXNG_URL = "http://searxng:8080"


def utc_now() -> str:
    return datetime.now(UTC).replace(microsecond=0).isoformat()


def max_rss_mb() -> float | None:
    if resource is None:
        return None
    try:
        usage = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    except Exception:
        return None
    if sys.platform == "darwin":
        return round(usage / (1024 * 1024), 2)
    return round(usage / 1024, 2)


def resource_hint() -> dict[str, Any]:
    return {
        "max_rss_mb": max_rss_mb(),
        "pid": os.getpid(),
    }


def json_safe(value: Any) -> Any:
    try:
        json.dumps(value)
        return value
    except TypeError:
        return str(value)


def make_result(provider: str, status: str, success: bool, started: float, **extra: Any) -> dict[str, Any]:
    result = {
        "provider": provider,
        "status": status,
        "success": success,
        "wall_time_seconds": round(time.perf_counter() - started, 3),
        "resource_hint": resource_hint(),
    }
    result.update({key: json_safe(value) for key, value in extra.items() if value is not None})
    return result


def write_silent_wav(path: Path, *, seconds: float = 1.0, sample_rate: int = 16000) -> None:
    frames = int(seconds * sample_rate)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(sample_rate)
        handle.writeframes(b"\x00\x00" * frames)


def stt_child(path: str, args: dict[str, Any], output: mp.Queue) -> None:
    started = time.perf_counter()
    try:
        from faster_whisper import WhisperModel

        model = WhisperModel(
            args["model"],
            device=args["device"],
            compute_type=args["compute_type"],
        )
        segments, info = model.transcribe(
            path,
            beam_size=args["beam_size"],
            language=args["language"],
        )
        rows = [
            {"start": segment.start, "end": segment.end, "text": segment.text.strip()}
            for segment in segments
            if segment.text.strip()
        ]
        output.put(
            make_result(
                "faster-whisper",
                "ok",
                True,
                started,
                model=args["model"],
                device=args["device"],
                compute_type=args["compute_type"],
                beam_size=args["beam_size"],
                language=getattr(info, "language", args["language"]),
                language_probability=getattr(info, "language_probability", None),
                audio_duration_seconds=getattr(info, "duration", None),
                transcript_text=" ".join(row["text"] for row in rows).strip(),
                segment_count=len(rows),
            )
        )
    except Exception as exc:  # pragma: no cover - provider/install dependent
        output.put(
            make_result(
                "faster-whisper",
                "degraded",
                False,
                started,
                model=args["model"],
                device=args["device"],
                compute_type=args["compute_type"],
                error=str(exc),
                traceback=traceback.format_exc(limit=5),
            )
        )


def run_stt(timeout: int, skip_heavy: bool) -> dict[str, Any]:
    started = time.perf_counter()
    model = os.getenv("STT_MODEL", "tiny.en")
    device = os.getenv("FASTER_WHISPER_DEVICE", "cpu")
    compute_type = os.getenv("FASTER_WHISPER_COMPUTE_TYPE", "int8")
    beam_size = int(os.getenv("FASTER_WHISPER_BEAM_SIZE", "1"))
    language = os.getenv("FASTER_WHISPER_LANGUAGE", "en")
    if skip_heavy:
        return make_result(
            "faster-whisper",
            "skipped",
            True,
            started,
            reason="--skip-heavy avoids model download/load and CPU transcription",
            model=model,
            device=device,
            compute_type=compute_type,
            beam_size=beam_size,
            language=language,
        )

    with tempfile.TemporaryDirectory(prefix="provider-benchmark-stt-") as tmpdir:
        wav_path = Path(tmpdir) / "silent-1s.wav"
        write_silent_wav(wav_path)
        result_queue: mp.Queue = mp.Queue(maxsize=1)
        process = mp.Process(
            target=stt_child,
            args=(str(wav_path), {
                "model": model,
                "device": device,
                "compute_type": compute_type,
                "beam_size": beam_size,
                "language": language,
            }, result_queue),
        )
        process.start()
        process.join(timeout)
        if process.is_alive():
            process.terminate()
            process.join(5)
            return make_result(
                "faster-whisper",
                "degraded",
                False,
                started,
                model=model,
                device=device,
                compute_type=compute_type,
                error=f"timed out after {timeout}s",
            )
        try:
            return result_queue.get_nowait()
        except queue.Empty:
            return make_result(
                "faster-whisper",
                "degraded",
                False,
                started,
                model=model,
                device=device,
                compute_type=compute_type,
                error=f"provider process exited with code {process.exitcode} and no result",
            )


def http_json(method: str, url: str, timeout: int, payload: dict[str, Any] | None = None) -> tuple[int | None, dict[str, Any] | None, str | None]:
    body = None
    headers = {"Accept": "application/json", "User-Agent": "khanect-provider-benchmark/1"}
    if payload is not None:
        body = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310 - operator supplied local/private URLs
            raw = response.read(1024 * 1024).decode("utf-8", errors="replace")
            try:
                data = json.loads(raw) if raw else {}
            except json.JSONDecodeError:
                data = {"raw": raw[:2000]}
            return response.status, data, None
    except urllib.error.HTTPError as exc:
        raw = exc.read(4096).decode("utf-8", errors="replace")
        return exc.code, None, raw or str(exc)
    except Exception as exc:  # pragma: no cover - network dependent
        return None, None, str(exc)


def run_ollama(timeout: int, skip_heavy: bool) -> dict[str, Any]:
    started = time.perf_counter()
    base_url = os.getenv("OLLAMA_BASE_URL", DEFAULT_OLLAMA_URL).rstrip("/")
    model = os.getenv("OLLAMA_MODEL", "qwen3:1.7b")
    if skip_heavy:
        url = f"{base_url}/api/tags"
        status_code, data, error = http_json("GET", url, timeout, None)
        status = "ok" if status_code == 200 else "degraded"
        return make_result(
            "ollama",
            status,
            status_code == 200,
            started,
            mode="probe-only",
            reason="--skip-heavy avoids text generation",
            base_url=base_url,
            model=model,
            status_code=status_code,
            model_count=len(data.get("models", [])) if isinstance(data, dict) else None,
            error=error,
        )

    payload = {
        "model": model,
        "prompt": "Reply with one short sentence: benchmark ok.",
        "stream": False,
        "options": {"num_predict": int(os.getenv("OLLAMA_NUM_PREDICT", "16"))},
    }
    status_code, data, error = http_json("POST", f"{base_url}/api/generate", timeout, payload)
    ok = status_code == 200 and isinstance(data, dict)
    return make_result(
        "ollama",
        "ok" if ok else "degraded",
        ok,
        started,
        mode="generate",
        base_url=base_url,
        model=model,
        status_code=status_code,
        response_preview=(data.get("response", "")[:500] if isinstance(data, dict) else None),
        done=data.get("done") if isinstance(data, dict) else None,
        error=error,
    )


def run_searxng(timeout: int, skip_heavy: bool) -> dict[str, Any]:
    started = time.perf_counter()
    base_url = os.getenv("SEARXNG_BASE_URL", DEFAULT_SEARXNG_URL).rstrip("/")
    if skip_heavy:
        return make_result(
            "searxng",
            "skipped",
            True,
            started,
            reason="--skip-heavy avoids live metasearch queries",
            base_url=base_url,
        )

    params = urllib.parse.urlencode(
        {
            "q": "Khanect provider benchmark",
            "format": "json",
            "language": os.getenv("SEARXNG_LANGUAGE", "en"),
            "pageno": "1",
        }
    )
    status_code, data, error = http_json("GET", f"{base_url}/search?{params}", timeout, None)
    results = data.get("results", []) if isinstance(data, dict) else []
    ok = status_code == 200 and isinstance(results, list)
    return make_result(
        "searxng",
        "ok" if ok else "degraded",
        ok,
        started,
        base_url=base_url,
        status_code=status_code,
        result_count=len(results) if isinstance(results, list) else None,
        error=error,
    )


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run serial, CPU-safe provider benchmark checks and emit JSON evidence. Does not start providers.",
    )
    parser.add_argument("--stt", action="store_true", help="Run faster-whisper STT check.")
    parser.add_argument("--ollama", action="store_true", help="Run Ollama check.")
    parser.add_argument("--searxng", action="store_true", help="Run SearXNG check.")
    parser.add_argument("--all", action="store_true", help="Run all provider checks serially.")
    parser.add_argument("--json-out", help="Write full JSON evidence to path.")
    parser.add_argument("--timeout", type=int, default=DEFAULT_TIMEOUT, help=f"Per-check timeout seconds. Default: {DEFAULT_TIMEOUT}.")
    parser.add_argument("--skip-heavy", action="store_true", help="Avoid model load/generation/live metasearch; use probe or skipped evidence only.")
    return parser.parse_args(argv)


def selected_checks(args: argparse.Namespace) -> list[str]:
    checks: list[str] = []
    if args.all or args.stt:
        checks.append("stt")
    if args.all or args.ollama:
        checks.append("ollama")
    if args.all or args.searxng:
        checks.append("searxng")
    return checks


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv or sys.argv[1:])
    started = time.perf_counter()
    checks = selected_checks(args)
    evidence: dict[str, Any] = {
        "generated_at": utc_now(),
        "command": [Path(sys.argv[0]).name, *(argv or sys.argv[1:])],
        "mode": "skip-heavy" if args.skip_heavy else "active-checks",
        "safe_defaults": {
            "serial_execution": True,
            "starts_providers": False,
            "vps_commands": False,
            "heavy_checks_opt_in_or_bounded": True,
        },
        "host": {
            "platform": platform.platform(),
            "python": sys.version.split()[0],
            "cwd": str(Path.cwd()),
        },
        "config": {
            "timeout_seconds": args.timeout,
            "stt_model": os.getenv("STT_MODEL", "tiny.en"),
            "faster_whisper_device": os.getenv("FASTER_WHISPER_DEVICE", "cpu"),
            "faster_whisper_compute_type": os.getenv("FASTER_WHISPER_COMPUTE_TYPE", "int8"),
            "ollama_base_url": os.getenv("OLLAMA_BASE_URL", DEFAULT_OLLAMA_URL),
            "ollama_model": os.getenv("OLLAMA_MODEL", "qwen3:1.7b"),
            "searxng_base_url": os.getenv("SEARXNG_BASE_URL", DEFAULT_SEARXNG_URL),
        },
        "checks": [],
    }

    for check in checks:
        if check == "stt":
            evidence["checks"].append(run_stt(args.timeout, args.skip_heavy))
        elif check == "ollama":
            evidence["checks"].append(run_ollama(args.timeout, args.skip_heavy))
        elif check == "searxng":
            evidence["checks"].append(run_searxng(args.timeout, args.skip_heavy))

    evidence["summary"] = {
        "selected_checks": checks,
        "status_counts": {},
        "total_wall_time_seconds": round(time.perf_counter() - started, 3),
    }
    for result in evidence["checks"]:
        status = result.get("status", "unknown")
        evidence["summary"]["status_counts"][status] = evidence["summary"]["status_counts"].get(status, 0) + 1
    if not checks:
        evidence["summary"]["note"] = "No checks selected. Use --stt, --ollama, --searxng, or --all."

    output = json.dumps(evidence, indent=2, sort_keys=True)
    print(output)
    if args.json_out:
        path = Path(args.json_out)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(output + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
