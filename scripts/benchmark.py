#!/usr/bin/env python3
"""
API Benchmark Script for Bunsible (Ansible Dashboard)

Usage:
    python3 scripts/benchmark.py

Requirements:
    - requests library (pip install requests)
    - Backend server running on localhost:8000
    - Default admin user (admin/admin123)
"""

import requests
import time
import statistics

BASE_URL = "http://localhost:8000/api"

def run_benchmark():
    # Login to get token
    print("Logging in...")
    login_resp = requests.post(f"{BASE_URL}/auth/login", data={"username": "admin", "password": "admin123"})

    if login_resp.status_code != 200:
        print(f"Login failed: {login_resp.status_code}")
        print("Make sure the backend is running and default admin user exists.")
        return

    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    endpoints = [
        ("GET", "/auth/me", None),
        ("GET", "/dashboard/stats", None),
        ("GET", "/dashboard/job-history?days=7", None),
        ("GET", "/inventories", None),
        ("GET", "/playbooks", None),
        ("GET", "/jobs", None),
        ("GET", "/schedules", None),
        ("GET", "/audit-logs", None),
    ]

    print("=" * 60)
    print("API BENCHMARK RESULTS")
    print("=" * 60)
    print(f"{'Endpoint':<35} {'Avg(ms)':<10} {'Min(ms)':<10} {'Max(ms)':<10}")
    print("-" * 60)

    for method, endpoint, data in endpoints:
        times = []
        for _ in range(10):
            start = time.perf_counter()
            if method == "GET":
                resp = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
            else:
                resp = requests.post(f"{BASE_URL}{endpoint}", headers=headers, json=data)
            end = time.perf_counter()
            times.append((end - start) * 1000)

        avg = statistics.mean(times)
        min_t = min(times)
        max_t = max(times)
        status = "OK" if resp.status_code == 200 else f"ERR({resp.status_code})"
        print(f"{method} {endpoint:<30} {avg:<10.2f} {min_t:<10.2f} {max_t:<10.2f} {status}")

    print("=" * 60)

    # Login benchmark
    print("\nLOGIN BENCHMARK (10 requests):")
    times = []
    for _ in range(10):
        start = time.perf_counter()
        resp = requests.post(f"{BASE_URL}/auth/login", data={"username": "admin", "password": "admin123"})
        end = time.perf_counter()
        times.append((end - start) * 1000)

    print(f"  Avg: {statistics.mean(times):.2f}ms | Min: {min(times):.2f}ms | Max: {max(times):.2f}ms")
    print("\nNote: Login is slower due to bcrypt password hashing (security feature)")

if __name__ == "__main__":
    run_benchmark()
