"""Exercise the React UI against a running FastAPI server using fictional data."""
import argparse
import io
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright


ROUTES = {
    "/": "Check before you trust.",
    "/identity": "Digital Identity",
    "/accounts": "Linked Accounts",
    "/profile": "Fake Profile Checker",
    "/image": "Image Analysis",
    "/scam": "Scam Message Detector",
    "/report": "Report Impersonation",
    "/safety": "Safety Recommendations",
    "/how": "How the Demo Works",
    "/future": "Future Development",
}


def test_browser(browser, base, out):
    page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def go(path):
        page.goto(base + path)
        expect(page.get_by_role("heading", level=1, name=ROUTES[path], exact=True)).to_be_visible()
        expect(page.get_by_role("navigation", name="Main navigation").locator('[aria-current="page"]')).to_have_count(1)

    def screenshot(name, current=page):
        current.screenshot(path=out / (name + ".png"), full_page=True, animations="disabled")

    for path in ROUTES:
        go(path)
    print("PASS all ten direct routes, titles and active navigation")

    go("/")
    expect(page.get_by_text("Live counts from this demo’s database.")).to_be_visible()
    initial = page.request.get(base + "/api/dashboard/stats").json()
    page.get_by_role("link", name="Check a message").click()
    page.get_by_role("button", name="Use sample scam").click()
    page.get_by_role("button", name="Analyse message").click()
    expect(page.get_by_text("High risk", exact=True)).to_be_visible()
    expect(page.get_by_text("Defanged links")).to_be_visible()
    expect(page.get_by_text("hxxp://sbi-kyc-update[.]xyz", exact=True)).to_be_visible()
    expected = str(initial["checks_run"]["scam_messages"] + 1)
    expect(page.locator(".metrics > div").filter(has_text="Messages checked").locator("dd")).to_have_text(expected)
    go("/")
    expect(page.locator(".metrics dd").first).to_have_text(expected)
    screenshot("desktop-dashboard")
    print("PASS dashboard sample, risk findings and live counter update")

    page.get_by_role("navigation").get_by_role("link", name="Scam Message Detector").click()
    page.get_by_role("button", name="Analyse message").click()
    expect(page.get_by_text("Paste the message you want to check.", exact=True)).to_be_visible()
    page.get_by_role("button", name="Genuine-style alert").click()
    page.get_by_role("button", name="Analyse message").click()
    expect(page.get_by_role("heading", name="Scam check result")).to_be_visible()
    expect(page.get_by_text("High risk", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Bank KYC phishing").click()
    page.get_by_role("button", name="Analyse message").click()
    expect(page.get_by_text("High risk", exact=True)).to_be_visible()
    screenshot("scam-result")
    print("PASS scam validation, genuine OTP warning and High phishing assessment")

    go("/profile")
    page.get_by_role("button", name="Suspicious sample profile").click()
    page.get_by_role("button", name="Check profile").click()
    expect(page.get_by_text("High risk", exact=True)).to_be_visible()
    expect(page.get_by_text("Warning signs", exact=True)).to_be_visible()
    page.get_by_role("button", name="Ordinary sample profile").click()
    page.get_by_role("button", name="Check profile").click()
    expect(page.get_by_role("heading", name="Profile check result")).to_be_visible()
    expect(page.get_by_text("High risk", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Too little information").click()
    page.get_by_role("button", name="Check profile").click()
    expect(page.get_by_text("Inconclusive", exact=True)).to_be_visible()
    print("PASS suspicious, ordinary and underspecified profile assessments")

    go("/image")
    page.get_by_role("button", name="Use synthetic sample image").click()
    page.get_by_role("button", name="Start analysis").click()
    expect(page.get_by_text("Indicators found", exact=True)).to_be_visible()
    expect(page.get_by_alt_text("JPEG recompression heat map")).to_be_visible()
    expect(page.get_by_text("SHA-256 fingerprint")).to_be_visible()
    screenshot("image-result")
    image = io.BytesIO()
    Image.new("RGB", (100, 80), "#398fba").save(image, format="PNG")
    page.get_by_label("Choose an image", exact=True).set_input_files({
        "name": "fictional-test.png", "mimeType": "image/png", "buffer": image.getvalue(),
    })
    page.get_by_role("button", name="Start analysis").click()
    expect(page.get_by_text("PNG · 100 × 80 px", exact=False)).to_be_visible()
    expect(page.get_by_text("Error Level Analysis skipped for PNG")).to_be_visible()
    print("PASS JPEG sample with ELA and real PNG file upload")

    go("/identity")
    page.get_by_role("button", name="Create demo identity").click()
    expect(page.get_by_text("Tick the box to confirm", exact=False)).to_be_visible()
    page.get_by_label("Nickname").fill("Demo Asha")
    page.get_by_role("checkbox").check()
    page.get_by_role("button", name="Create demo identity").click()
    expect(page.get_by_role("heading", name="Demo identity ready")).to_be_visible()
    expect(page.get_by_text("Demo identity active")).to_be_visible()
    page.get_by_role("link", name="Link demo accounts").click()
    page.get_by_role("button", name="Instagram", exact=True).click()
    page.get_by_label("Fictional handle").fill("demo.one")
    page.get_by_role("button", name="Link demo account").click()
    expect(page.get_by_role("heading", name="@demo.one")).to_be_visible()
    page.get_by_role("button", name="Facebook", exact=True).click()
    page.get_by_label("Fictional handle").fill("demo.one")
    page.get_by_role("button", name="Link demo account").click()
    account_tokens = page.locator(".account-list code")
    expect(account_tokens).to_have_count(2)
    a, b = account_tokens.all_text_contents()
    assert a.startswith("pid_") and b.startswith("pid_") and a != b
    page.get_by_role("button", name="Pause").first.click()
    expect(page.get_by_text("Paused (demo)", exact=True)).to_be_visible()
    screenshot("linked-accounts")
    page.get_by_role("button", name="Resume").click()
    expect(page.get_by_text("Paused (demo)", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Remove").last.click()
    page.get_by_role("button", name="Confirm removal").click()
    expect(account_tokens).to_have_count(1)
    page.reload()
    expect(page.locator(".account-list code")).to_have_count(1)
    print("PASS identity consent, two HMAC links across platforms, pause, resume, removal and reload")

    go("/report")
    page.get_by_role("button", name="Save local report").click()
    expect(page.get_by_text("Enter the impersonating username.")).to_be_visible()
    page.get_by_role("button", name="Fill a sample impersonation report").click()
    screenshot("report-form")
    page.get_by_role("button", name="Save local report").click()
    reference = page.locator(".report-reference code")
    expect(reference).to_be_visible()
    ref = reference.inner_text()
    assert ref.startswith("DKA-")
    page.get_by_role("button", name="Simulate next review step").click()
    expect(page.get_by_text("Under Review", exact=True).first).to_be_visible()
    expect(page.get_by_text("Simulated step: a real service would assign a reviewer.", exact=False)).to_be_visible()
    page.reload()
    page.get_by_label("Reference number", exact=True).fill(ref)
    page.get_by_role("button", name="Check status").click()
    expect(page.get_by_text("Simulated step: a real service would assign a reviewer.", exact=False)).to_be_visible()
    screenshot("report-status")
    print("PASS report validation, SQLite reference, status progression and lookup after reload")

    go("/safety")
    page.get_by_text("Links and messages", exact=True).click()
    expect(page.get_by_text("Do not tap links in unexpected", exact=False)).to_be_visible()
    expect(page.get_by_role("link", name="Call 1930")).to_have_attribute("href", "tel:1930")
    page.get_by_role("navigation").get_by_role("link", name="How the Demo Works").click()
    expect(page.get_by_role("heading", name="How the Demo Works")).to_be_visible()
    page.go_back()
    expect(page.get_by_role("heading", level=1, name="Safety Recommendations")).to_be_visible()
    print("PASS safety accordion, helpline, sidebar and browser history")

    for width, height in ((768, 1024), (390, 844), (320, 720)):
        mobile = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        mobile.on("pageerror", lambda error: errors.append(str(error)))
        mobile.goto(base)
        expect(mobile.get_by_role("heading", level=1)).to_be_visible()
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Overflow at width {width}"
        menu = mobile.get_by_role("button", name="Open navigation")
        menu.click()
        expect(mobile.get_by_role("dialog")).to_be_visible()
        mobile.keyboard.press("Escape")
        expect(mobile.get_by_role("dialog")).to_have_count(0)
        expect(menu).to_be_focused()
        menu.click()
        mobile.get_by_role("dialog").get_by_role("link", name="Image Analysis").click()
        expect(mobile.get_by_role("heading", level=1, name="Image Analysis")).to_be_visible()
        expect(mobile.get_by_role("dialog")).to_have_count(0)
        if width == 390:
            mobile.goto(base)
            expect(mobile.locator(".metrics dd").first).to_be_visible()
            screenshot("mobile-dashboard", mobile)
        mobile.close()
    print("PASS drawer, Escape focus return and responsive layout at 768, 390 and 320 px")
    assert not errors, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:8000")
    parser.add_argument("--output", type=Path, default=Path("screenshots/current"))
    parser.add_argument("--chromium", help="Optional path to a system Chromium executable")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        test_browser(browser, args.base.rstrip("/"), args.output)
        browser.close()


if __name__ == "__main__":
    main()
