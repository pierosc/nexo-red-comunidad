import assert from "node:assert/strict";
import test from "node:test";
import { matchesProfile } from "../app/profileSearch.ts";

const profile = {
  full_name: "Érika Muñoz",
  cohort: "Lima 200",
  city: "Huánuco",
  profession: "Médica",
};

test("el buscador global y el directorio admiten nombres con y sin tildes", () => {
  assert.ok(matchesProfile(profile, "erika"));
  assert.ok(matchesProfile(profile, "  MUNOZ    éri "));
  assert.ok(matchesProfile({ ...profile, full_name: "Erika" }, "Érika"));
});

test("la búsqueda combina promoción, nombre, profesión y ciudad", () => {
  assert.ok(matchesProfile(profile, "Lima 200"));
  assert.ok(matchesProfile(profile, "200 medica"));
  assert.ok(matchesProfile(profile, "huanuco erika"));
  assert.ok(!matchesProfile(profile, "erika 201"));
});

test("una búsqueda vacía conserva todos los perfiles y omite campos sin datos", () => {
  const basic = { ...profile, city: null, profession: null };
  assert.ok(matchesProfile(basic, "   "));
  assert.ok(!matchesProfile(basic, "null"));
  assert.ok(!matchesProfile(basic, "medica"));
});
