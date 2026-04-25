#!/bin/bash

echo -e "\n=== INLINE CLOUDFLARE WAF PROXY TEST ===\n"

echo "[1] Sending 1 Good Request (Should return 200 OK from HTTPBIN)"
curl -s -w "HTTP Status: %{http_code}\n\n" -o /dev/null "http://localhost/edge/ip" -H "X-Forwarded-Target: https://httpbin.org" -H "Authorization: Bearer valid_inline_token"

echo "[2] Simulating Spam Bot... (Sending 20 fast requests)"
for i in {1..20}; do
    STATUS=$(curl -s -w "%{http_code}" -o /dev/null "http://localhost/edge/ip" -H "X-Forwarded-Target: https://httpbin.org" -H "Authorization: Bearer inline_spam_token_x")
    if [ "$STATUS" = "200" ]; then
        echo -e "Request $i - \033[0;32mHTTP 200 (Allowed)\033[0m"
    else
        echo -e "Request $i - \033[0;31mHTTP $STATUS (BLOCKED BY SHIELDCORE)\033[0m"
    fi
done

echo -e "\nTest Complete! Check your Dashboard UI for the real-time events."
