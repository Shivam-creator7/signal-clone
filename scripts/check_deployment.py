"""Check that the public web and API releases match a Git revision."""

import argparse
import json
import subprocess
import time
from urllib.error import URLError
from urllib.request import urlopen

WEB = "https://signal-clone-shivam.vercel.app/login"
API = "https://api-production-aeb90c8b.up.railway.app/health"


def check(url, expected):
    # Each retry must sample the current release, even if a CDN cached the last probe.
    probe = f"{url}?check={expected}&t={time.time_ns()}"
    with urlopen(probe, timeout=15) as response:
        if url == WEB:
            return response.headers.get("X-Web-Revision")
        health = json.load(response)
        if health.get("status") == "ok":
            return health.get("revision")
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wait", type=int, default=0, help="seconds to wait for builds")
    args = parser.parse_args()
    expected = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    print("Expected", expected)
    deadline = time.monotonic() + args.wait
    while True:
        matches = True
        for name, url in (("Vercel", WEB), ("Railway", API)):
            try:
                revision = check(url, expected)
                print(name, revision or "revision unavailable", flush=True)
                matches &= revision == expected
            except (URLError, TimeoutError, ValueError) as error:
                matches = False
                print(name, error, flush=True)
        if matches:
            return 0
        if time.monotonic() >= deadline:
            return 1
        time.sleep(min(10, max(0, deadline - time.monotonic())))


if __name__ == "__main__":
    raise SystemExit(main())
