import type { Profile } from "./NexoApp";

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es").trim();
}

export function matchesProfile(profile: Profile, query: string) {
  const terms = normalize(query);
  if (!terms) return true;
  const searchable = normalize([profile.full_name, profile.cohort, profile.city, profile.profession].join(" "));
  return terms.split(/\s+/).every((term) => searchable.includes(term));
}
