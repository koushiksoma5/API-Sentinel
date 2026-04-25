#!/usr/bin/env python3
"""
╔══════════════════════════════════════════════════════════════╗
║        API ABUSE TRAFFIC SIMULATOR v2.0                     ║
║  Comprehensive attack pattern simulator for testing the     ║
║  Watchtower + ShieldCore defense system.                    ║
╚══════════════════════════════════════════════════════════════╝
"""

import requests
import time
import random
import threading
import sys

BASE_URL = "http://localhost:8000/api"

# ANSI Colors
RED = "\033[91m"
GREEN = "\033[92m"
YELLOW = "\033[93m"
BLUE = "\033[94m"
MAGENTA = "\033[95m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"

ENDPOINTS = [
    "/protected",
    "/data/1", "/data/2", "/data/3", "/data/4",
    "/data/5", "/data/6", "/data/7", "/data/8",
    "/data/9", "/data/10", "/data/11", "/data/12",
]


def banner():
    print(f"""
{CYAN}{BOLD}╔══════════════════════════════════════════════════════════════╗
║           🛡️  API ABUSE TRAFFIC SIMULATOR  🛡️               ║
║              Watchtower + ShieldCore Tester                  ║
╚══════════════════════════════════════════════════════════════╝{RESET}
    """)


def status(color, label, msg):
    print(f"  {color}[{label}]{RESET} {msg}")


def make_request(endpoint="/protected", token="anonymous", extra_headers=None):
    headers = {"Authorization": f"Bearer {token}"}
    if extra_headers:
        headers.update(extra_headers)
    try:
        resp = requests.get(f"{BASE_URL}{endpoint}", headers=headers, timeout=5)
        return resp.status_code, resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
    except Exception as e:
        return 0, {"error": str(e)}


# ─────────────────────────────────────────────────────
# Attack Pattern 1: Normal Traffic (Baseline)
# ─────────────────────────────────────────────────────
def send_normal_traffic():
    print(f"\n{GREEN}{BOLD}━━━ Pattern 1: Normal Traffic (Baseline) ━━━{RESET}")
    print(f"  Sending 8 normal requests with random tokens...\n")
    for i in range(8):
        token = f"normal-user-{random.randint(1, 5)}"
        code, body = make_request("/protected", token)
        if code == 200:
            status(GREEN, f"{code}", f"Normal request #{i+1} with token={token[:20]}")
        elif code == 403:
            status(RED, f"{code}", f"Blocked! {body.get('detail', '')}")
        else:
            status(YELLOW, f"{code}", f"Unexpected response")
        time.sleep(0.5)


# ─────────────────────────────────────────────────────
# Attack Pattern 2: Rate Abuse (Burst Flood)
# ─────────────────────────────────────────────────────
def send_rate_abuse():
    print(f"\n{RED}{BOLD}━━━ Pattern 2: Rate Abuse (Burst Flood) ━━━{RESET}")
    token = "rate-abuse-attacker-001"
    print(f"  Flooding 65 requests with token={token}")
    print(f"  (Threshold: 50 req/min → should trigger RATE_ABUSE rule)\n")

    results = {"success": 0, "blocked": 0, "error": 0}
    lock = threading.Lock()

    def burst(i):
        code, body = make_request("/protected", token)
        with lock:
            if code == 200:
                results["success"] += 1
            elif code == 403:
                results["blocked"] += 1
                if results["blocked"] <= 3:
                    status(RED, "BLOCKED", f"Request #{i}: {body.get('detail', '')}")
            else:
                results["error"] += 1

    threads = []
    for i in range(65):
        t = threading.Thread(target=burst, args=(i,))
        threads.append(t)
        t.start()
        time.sleep(0.02)

    for t in threads:
        t.join()

    print(f"\n  {GREEN}Passed: {results['success']}{RESET}  |  "
          f"{RED}Blocked: {results['blocked']}{RESET}  |  "
          f"{YELLOW}Errors: {results['error']}{RESET}")


# ─────────────────────────────────────────────────────
# Attack Pattern 3: Token Replay (Multi-IP)
# ─────────────────────────────────────────────────────
def send_token_replay():
    print(f"\n{MAGENTA}{BOLD}━━━ Pattern 3: Token Replay (Multi-IP) ━━━{RESET}")
    token = "stolen-token-replay-001"
    fake_ips = [f"192.168.{random.randint(1,255)}.{random.randint(1,255)}" for _ in range(5)]
    print(f"  Replaying token from {len(fake_ips)} different IPs")
    print(f"  (Threshold: >2 IPs in 5 min → TOKEN_REPLAY rule)\n")

    for ip in fake_ips:
        code, body = make_request("/protected", token, {"X-Forwarded-For": ip})
        if code == 403:
            status(RED, "BLOCKED", f"IP={ip}: {body.get('detail', '')}")
        else:
            status(BLUE, f"{code}", f"IP={ip}: Request accepted")
        time.sleep(0.3)


# ─────────────────────────────────────────────────────
# Attack Pattern 4: Endpoint Scanning
# ─────────────────────────────────────────────────────
def send_endpoint_scan():
    print(f"\n{YELLOW}{BOLD}━━━ Pattern 4: Endpoint Scanning ━━━{RESET}")
    token = "scanner-bot-001"
    print(f"  Rapidly scanning {len(ENDPOINTS)} unique endpoints")
    print(f"  (Threshold: >=10 endpoints in 2 min → WORKFLOW_ABUSE rule)\n")

    for i, ep in enumerate(ENDPOINTS):
        code, body = make_request(ep, token)
        if code == 403:
            status(RED, "BLOCKED", f"Endpoint {ep}: {body.get('detail', '')}")
        else:
            status(CYAN, f"{code}", f"Endpoint {ep}: Accessed")
        time.sleep(0.15)


# ─────────────────────────────────────────────────────
# Attack Pattern 5: Slow-Drip Attack
# ─────────────────────────────────────────────────────
def send_slow_drip():
    print(f"\n{BLUE}{BOLD}━━━ Pattern 5: Slow-Drip Attack ━━━{RESET}")
    token = "slow-drip-attacker-001"
    print(f"  Sending requests just below threshold (1 req/1.5s for 30s)")
    print(f"  This should NOT trigger defenses (tests false-positive rate)\n")

    for i in range(20):
        code, body = make_request("/protected", token)
        if code == 403:
            status(RED, "FALSE POS", f"Request #{i+1} blocked: {body.get('detail', '')}")
        else:
            status(GREEN, f"  OK  ", f"Request #{i+1} accepted")
        time.sleep(1.5)


# ─────────────────────────────────────────────────────
# Attack Pattern 6: Combined Multi-Vector Attack
# ─────────────────────────────────────────────────────
def send_combined_attack():
    print(f"\n{RED}{BOLD}━━━ Pattern 6: Combined Multi-Vector Attack ━━━{RESET}")
    print(f"  Running rate abuse + endpoint scan simultaneously\n")

    t1 = threading.Thread(target=send_rate_abuse)
    t2 = threading.Thread(target=send_endpoint_scan)
    t1.start()
    t2.start()
    t1.join()
    t2.join()


# ─────────────────────────────────────────────────────
# Interactive Menu
# ─────────────────────────────────────────────────────
def menu():
    banner()
    patterns = {
        "1": ("Normal Traffic (Baseline)", send_normal_traffic),
        "2": ("Rate Abuse (Burst Flood)", send_rate_abuse),
        "3": ("Token Replay (Multi-IP)", send_token_replay),
        "4": ("Endpoint Scanning", send_endpoint_scan),
        "5": ("Slow-Drip Attack", send_slow_drip),
        "6": ("Combined Multi-Vector", send_combined_attack),
        "7": ("Run All Patterns", None),
    }

    print(f"  {BOLD}Select an attack pattern:{RESET}\n")
    for key, (name, _) in patterns.items():
        color = GREEN if key == "1" else RED if key in ("2", "6", "7") else YELLOW
        print(f"    {color}{key}.{RESET} {name}")
    print(f"    {CYAN}0.{RESET} Exit\n")

    choice = input(f"  {BOLD}Enter choice [0-7]: {RESET}").strip()

    if choice == "0":
        print(f"\n  {CYAN}Goodbye!{RESET}\n")
        sys.exit(0)
    elif choice == "7":
        for key in ["1", "2", "3", "4", "5"]:
            patterns[key][1]()
            time.sleep(2)
    elif choice in patterns:
        patterns[choice][1]()
    else:
        print(f"\n  {RED}Invalid choice.{RESET}")
        return

    print(f"\n{GREEN}{BOLD}━━━ Simulation Complete ━━━{RESET}\n")
    again = input(f"  Run another pattern? [y/N]: ").strip().lower()
    if again == "y":
        menu()


if __name__ == "__main__":
    if len(sys.argv) > 1:
        # Quick mode: pass pattern number as argument
        pattern_map = {
            "1": send_normal_traffic,
            "2": send_rate_abuse,
            "3": send_token_replay,
            "4": send_endpoint_scan,
            "5": send_slow_drip,
            "6": send_combined_attack,
        }
        if sys.argv[1] == "all":
            banner()
            for fn in [send_normal_traffic, send_rate_abuse,
                       send_token_replay, send_endpoint_scan, send_slow_drip]:
                fn()
                time.sleep(2)
        elif sys.argv[1] in pattern_map:
            banner()
            pattern_map[sys.argv[1]]()
        else:
            print(f"Usage: python test_traffic.py [1-6|all]")
    else:
        menu()
