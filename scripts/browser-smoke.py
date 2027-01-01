"""Test the local demo in an isolated Chromium/Edge browser profile."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
base_url = os.environ.get("DEMO_URL", "http://127.0.0.1:4173")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("DEMO_BROWSER_CHANNEL") or None)
    page = browser.new_page(viewport={"width": 1280, "height": 800}, base_url=base_url)
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    page.goto("/")
    expect(page.get_by_role("heading", name="Atención y captación")).to_be_visible()
    expect(page.get_by_text("Asistente de demostración")).to_be_visible()
    page.get_by_role("button", name="Precios", exact=True).click()
    expect(page.get_by_text("El taller de inicio cuesta", exact=False)).to_be_visible()
    page.get_by_label("Mensaje", exact=True).fill("Quiero reservar")
    page.get_by_role("button", name="Enviar").click()
    page.get_by_role("log").get_by_role("button", name="Registrar solicitud").click()
    page.get_by_label("Alias ficticio").fill("Visitante demo")
    page.get_by_label("Correo ficticio").fill("visitante@example.org")
    page.get_by_role("button", name="Guardar solicitud").click()
    expect(page.locator("#total-leads")).to_have_text("0")
    assert not page.get_by_role("checkbox").evaluate("(node) => node.validity.valid")
    page.get_by_role("checkbox").check()
    page.get_by_role("button", name="Guardar solicitud").click()
    expect(page.get_by_role("alert").filter(has_text="Usa un correo ficticio")).to_be_visible()
    page.get_by_label("Correo ficticio").fill("visitante@example.com")
    page.get_by_role("button", name="Guardar solicitud").click()
    page.get_by_label("Estado de Visitante demo").select_option("En revisión")
    page.get_by_label("Mensaje", exact=True).fill("Quiero hablar con una persona")
    page.get_by_role("button", name="Enviar").click()
    page.get_by_role("button", name="Pedir derivación").click()
    page.get_by_label("Alias ficticio").fill("Contacto demo")
    page.get_by_label("Correo ficticio").fill("contacto@example.com")
    page.get_by_role("checkbox").check()
    page.get_by_role("button", name="Guardar solicitud").click()
    expect(page.locator("#total-handoff")).to_have_text("1")
    expect(page.locator("#total-leads")).to_have_text("2")
    page.get_by_role("button", name="Actividad").click()
    expect(page.locator("#events").get_by_role("heading", name="Estado actualizado")).to_be_visible()
    expect(page.locator("#events").get_by_role("heading", name="Derivación humana")).to_be_visible()
    expect(page.locator("#events").get_by_role("heading", name="Consulta resuelta")).to_be_visible()
    page.get_by_role("button", name="Solicitudes", exact=True).click()
    if os.environ.get("DEMO_SCREENSHOT") == "1":
        (root / "docs").mkdir(exist_ok=True)
        page.screenshot(path=root / "docs" / "demo.png", animations="disabled", full_page=True)
    page.reload()
    expect(page.get_by_label("Estado de Visitante demo")).to_have_value("En revisión")
    expect(page.locator("#total-handoff")).to_have_text("1")
    expect(page.get_by_text("Quiero hablar con una persona")).to_have_count(0)
    page.get_by_label("Estado de Visitante demo").select_option("Cerrado")
    expect(page.locator("#total-open")).to_have_text("1")
    page.set_viewport_size({"width": 375, "height": 812})
    assert page.locator("body").evaluate("(node) => node.scrollWidth <= window.innerWidth")
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Borrar datos de la demo").click()
    page.reload()
    expect(page.locator("#total-leads")).to_have_text("0")
    page.get_by_role("button", name="Actividad").click()
    expect(page.get_by_text("Aún no hay actividad.")).to_be_visible()
    assert not errors, errors
    assert requests and all(url.startswith(base_url + "/") for url in requests), requests
    assert base_url + "/api/answer" not in requests
    print("Browser smoke OK: FAQ, consent, synthetic email, capture, handoff, activity, reload, mobile layout and reset.")
    browser.close()
