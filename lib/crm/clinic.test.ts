// Ejecutar: node --test lib/crm/clinic.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatClp, nextSlots, slotLabel } from "./clinic.ts";

test("los horarios saltan el fin de semana y empiezan el próximo día hábil", () => {
  const slots = nextSlots(new Date(2026, 11, 18, 20)); // viernes 18-12-2026, 20:00
  assert.equal(slots.length, 3);
  for (const s of slots) {
    const d = new Date(s.at);
    assert.equal(d.getDate(), 21);
    assert.notEqual(d.getDay(), 0);
    assert.notEqual(d.getDay(), 6);
  }
  assert.equal(new Date(slots[0].at).getHours(), 8);
  assert.equal(new Date(slots[1].at).getMinutes(), 30);
});

test("los horarios del mismo día nunca quedan en el pasado", () => {
  const slots = nextSlots(new Date(2026, 11, 16, 8, 40)); // miércoles 8:40
  assert.ok(slots.every((s) => new Date(s.at).getTime() > new Date(2026, 11, 16, 8, 40).getTime()));
  assert.equal(new Date(slots[0].at).getHours(), 9);
});

test("montos en CLP según el idioma", () => {
  assert.match(formatClp(12990, "es"), /12\.990/);
  assert.match(formatClp(12990, "en"), /12,990/);
});

test("etiqueta del horario con día y hora", () => {
  const [slot] = nextSlots(new Date(2026, 11, 18, 20));
  assert.equal(slotLabel(slot, "es"), "lunes 21 a las 8:00");
  assert.equal(slotLabel(slot, "en"), "Monday 21 at 8:00");
});
