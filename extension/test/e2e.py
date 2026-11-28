"""End-to-end check of the unpacked extension in Chrome for Testing (Playwright).

1. node test/stand-in-servers.mjs   (dev pages by Host on :8099 + a stand-in API on :3000 with the real response shape)
   or point the extension at the real API and stop the stand-in API.
2. python3 test/e2e.py <path to Chrome for Testing>   → screenshots in test/shots/

Fake domains are mapped to 127.0.0.1 with --host-resolver-rules: nothing leaves the machine.
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
EXT = os.path.join(HERE, '..', 'dist')
OUT = os.path.join(HERE, 'shots')
CHROME = sys.argv[1] if len(sys.argv) > 1 else None


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            os.path.join(HERE, '.profile'), executable_path=CHROME, headless=False,
            args=[f'--disable-extensions-except={EXT}', f'--load-extension={EXT}', '--headless=new',
                  '--host-resolver-rules=MAP * 127.0.0.1:8099, EXCLUDE localhost'],
            viewport={'width': 1280, 'height': 800})
        await asyncio.sleep(1.5)
        page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        sensitive = 'input[type=password], input[autocomplete="one-time-code"], input[autocomplete="cc-number"]'

        async def typed_chars(url):
            await page.goto(url); await asyncio.sleep(0.8)
            await page.click(sensitive); await asyncio.sleep(1.5)
            await page.keyboard.type('secret123')
            return await page.eval_on_selector(sensitive, 'e => e.value.length')

        checks = [
            ('lookalike domain is blocked', 'http://betbank-alerte.xyz/login', 0),
            ('visual-only clone is blocked (AI layer)', 'http://auth-portal-secure.net/x', 0),
            ('official domain is untouched', 'http://betbank.example/login', 9),
            ('ordinary site is untouched', 'http://forum-gaming-tn.com/login', 9),
        ]
        failed = 0
        for name, url, expected in checks:
            got = await typed_chars(url)
            ok = got == expected
            failed += not ok
            print(f"{'PASS' if ok else 'FAIL'}  {name}: {got} characters reached the field")
            await page.screenshot(path=os.path.join(OUT, url.split('/')[2] + '.png'))

        await page.goto('http://chat.example/'); await asyncio.sleep(0.8)
        await page.click('#msg'); await page.keyboard.type('482913'); await asyncio.sleep(0.8)
        await page.screenshot(path=os.path.join(OUT, 'chat-code.png'))
        print('INFO  chat code banner screenshot: test/shots/chat-code.png')
        await ctx.close()
        sys.exit(1 if failed else 0)

asyncio.run(main())
