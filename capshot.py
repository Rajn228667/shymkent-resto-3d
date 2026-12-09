import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True, args=['--use-angle=d3d11'])
        pg = await b.new_page(viewport={'width': 1600, 'height': 900})
        logs = []
        pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        await pg.goto('http://localhost:8765/shymkent-resto-3d/index.html?cam=overview&t=day&still=1')
        await pg.wait_for_function('window.__ready === true', timeout=60000)
        # custom: east cap closeup from the forecourt (frame coords via __fw)
        await pg.evaluate('''() => {
          const s = window.__scene;
          // place camera: use exposed hook if any — fallback modify through window.__setCam custom
        }''')
        await pg.evaluate("window.__setCam && window.__setCam(0,0,0,0,0,0)")
        await b.close()
asyncio.run(main())
