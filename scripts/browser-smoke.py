"""Test the local demo in an isolated Chromium/Edge browser profile."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
base_url = os.environ.get("DEMO_URL", "http://127.0.0.1:4173")
simulate_channel = os.environ.get("DEMO_EXPECT_CHANNEL") == "1"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get("DEMO_BROWSER_CHANNEL") or None)
    page = browser.new_page(viewport={"width": 1280, "height": 800}, base_url=base_url)
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    page.goto("/")
    expect(page.get_by_role("heading", name="Atención y captación")).to_be_visible()
    expect(page.get_by_text("Soy el asistente de Taller Nube", exact=False)).to_be_visible()
    page.get_by_role("button", name="Precios", exact=True).click()
    expect(page.get_by_text("El taller de inicio cuesta", exact=False)).to_be_visible()
    page.reload()
    expect(page.get_by_text("El taller de inicio cuesta", exact=False)).to_have_count(0)
    page.get_by_role("checkbox", name="Guardar conversación ficticia", exact=False).check()
    page.get_by_role("button", name="Precios", exact=True).click()
    page.reload()
    expect(page.get_by_text("El taller de inicio cuesta", exact=False)).to_be_visible()
    message = page.get_by_label("Mensaje", exact=True)
    message.fill("¿Y eso qué incluye?")
    page.get_by_role("button", name="Enviar").click()
    expect(page.get_by_text("Para el taller de inicio te damos arcilla", exact=False)).to_be_visible()
    channel = page.get_by_role("button", name="Simular mensaje de bandeja")
    if simulate_channel:
        channel.click()
    else:
        expect(channel).to_be_hidden()
        message.fill("Me gustaría reservar el taller de inicio")
        page.get_by_role("button", name="Enviar").click()
    page.get_by_role("log").get_by_role("button", name="Registrar solicitud").click()
    page.get_by_label("Alias ficticio").fill("Visitante demo")
    page.get_by_label("Correo ficticio").fill("visitante@example.org")
    page.get_by_label("Tema de interés").select_option("talleres")
    page.get_by_label("Plazo").select_option("Este mes")
    consent = page.get_by_role("checkbox", name="Acepto guardar", exact=False)
    page.get_by_role("button", name="Guardar solicitud").click()
    expect(page.locator("#total-leads")).to_have_text("0")
    assert not consent.evaluate("(node) => node.validity.valid")
    consent.check()
    page.get_by_role("button", name="Guardar solicitud").click()
    expect(page.get_by_role("alert").filter(has_text="Usa un correo ficticio")).to_be_visible()
    page.get_by_label("Correo ficticio").fill("visitante@example.com")
    page.get_by_role("button", name="Guardar solicitud").click()
    source = "Bandeja simulada" if simulate_channel else "Chat web"
    expect(page.get_by_text(f"Talleres · Este mes · {source}", exact=True)).to_be_visible()
    page.get_by_label("Estado de Visitante demo").select_option("En revisión")
    page.get_by_role("button", name="Simular seguimiento de Visitante demo").click()
    expect(page.get_by_text("Seguimiento simulado registrado")).to_be_visible()
    if os.environ.get("DEMO_SCREENSHOT") == "1":
        (root / "docs").mkdir(exist_ok=True)
        page.screenshot(path=root / "docs" / "demo.png", animations="disabled", full_page=True)
    message.fill("¿Con quién hablo?")
    page.get_by_role("button", name="Enviar").click()
    expect(page.get_by_text("Soy el asistente virtual de Taller Nube", exact=False)).to_be_visible()
    message.fill("Necesito ayuda del equipo")
    page.get_by_role("button", name="Enviar").click()
    page.get_by_role("button", name="Pedir derivación").click()
    page.get_by_label("Alias ficticio").fill("Contacto demo")
    page.get_by_label("Correo ficticio").fill("contacto@example.com")
    consent.check()
    page.get_by_role("button", name="Guardar solicitud").click()
    expect(page.locator("#total-handoff")).to_have_text("1")
    expect(page.locator("#total-leads")).to_have_text("2")
    expect(page.get_by_text("Asistente en pausa por derivación humana.")).to_be_visible()
    expect(message).to_be_disabled()
    page.get_by_role("button", name="Actividad").click()
    expect(page.locator("#events").get_by_role("heading", name="Estado actualizado")).to_be_visible()
    expect(page.locator("#events").get_by_role("heading", name="Derivación humana")).to_be_visible()
    expect(page.locator("#events").get_by_role("heading", name="Consulta resuelta")).to_have_count(3)
    expect(page.locator("#events").get_by_role("heading", name="Seguimiento simulado")).to_be_visible()
    page.get_by_role("button", name="Solicitudes", exact=True).click()
    page.reload()
    expect(page.get_by_label("Estado de Visitante demo")).to_have_value("En revisión")
    expect(page.locator("#total-handoff")).to_have_text("1")
    expect(page.get_by_text("Necesito ayuda del equipo")).to_be_visible()
    expect(message).to_be_disabled()
    page.get_by_role("button", name="Reanudar asistente").click()
    expect(message).to_be_enabled()
    page.get_by_role("checkbox", name="Guardar conversación ficticia", exact=False).uncheck()
    page.reload()
    expect(page.get_by_text("Necesito ayuda del equipo")).to_have_count(0)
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
    print(f"Browser smoke OK: FAQ context, opt-in memory, qualification, consent, handoff pause/resume, follow-up, mobile layout and reset. Simulated channel: {simulate_channel}.")
    browser.close()
