"use client";

import { ArrowRight, ChevronRight, Search, X } from "lucide-react";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { Profile } from "./NexoApp";
import { matchesProfile } from "./profileSearch";
import "./peopleSearch.css";

type PeopleSearchProps = {
  profiles: Profile[];
  value: string;
  onChange: (query: string) => void;
  onOpen: (profile: Profile) => void;
  onShowAll: () => void;
  renderAvatar: (profile: Profile) => ReactNode;
};

export function PeopleSearch({ profiles, value, onChange, onOpen, onShowAll, renderAvatar }: PeopleSearchProps) {
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const expanded = open && Boolean(value.trim());
  const matches = useMemo(() => expanded
    ? profiles.filter((person) => matchesProfile(person, value))
    : [], [expanded, profiles, value]);
  const suggestions = matches.slice(0, 5);
  const selected = Math.min(active, suggestions.length);
  const optionId = (index: number) => `${listId}-${index}`;

  function close() {
    setOpen(false);
    setActive(0);
    input.current?.blur();
  }

  function choose(index: number) {
    close();
    if (index === suggestions.length) onShowAll();
    else onOpen(suggestions[index]);
  }

  function optionProps(index: number) {
    return {
      id: optionId(index),
      role: "option",
      "aria-selected": selected === index,
      tabIndex: -1,
      onMouseEnter: () => setActive(index),
    };
  }

  return (
    <div
      className={`global-search people-search${open ? " is-open" : ""}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setActive(0);
        }
      }}
    >
      <div className="people-search-field">
        <Search size={18} aria-hidden="true" />
        <input
          ref={input}
          role="combobox"
          aria-label="Buscar personas y promociones"
          aria-autocomplete="list"
          aria-controls={expanded ? listId : undefined}
          aria-expanded={expanded}
          aria-activedescendant={matches.length ? optionId(selected) : undefined}
          autoComplete="off"
          placeholder="Buscar personas, promociones..."
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            onChange(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") {
              event.preventDefault();
              close();
            } else if (matches.length && event.key === "Enter") {
              event.preventDefault();
              choose(selected);
            } else if (matches.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              const count = suggestions.length + 1;
              const next = (selected + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
              setActive(next);
              document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        {(open || value) && (
          <button
            className="people-search-clear"
            type="button"
            aria-label={value ? "Limpiar búsqueda" : "Cerrar búsqueda"}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (!value) return close();
              onChange("");
              setActive(0);
              input.current?.focus();
            }}
          >
            <X size={17} />
          </button>
        )}
      </div>
      {expanded && (
        <div className="people-search-popover">
          <div
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-label="Resultados de búsqueda"
            onMouseDown={(event) => event.preventDefault()}
          >
            {suggestions.map((person, index) => (
              <button type="button" key={person.id} {...optionProps(index)} onClick={() => choose(index)}>
                {renderAvatar(person)}
                <span>
                  <strong>{person.full_name}</strong>
                  <small>{[person.cohort, person.profession || person.city].filter(Boolean).join(" · ")}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
            {matches.length > 0 && (
              <button type="button" className="people-search-all" {...optionProps(suggestions.length)} onClick={() => choose(suggestions.length)}>
                {matches.length === 1 ? "Ver en el directorio" : `Ver los ${matches.length} resultados`}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
          {!matches.length && (
            <p role="status"><strong>Sin resultados</strong>Prueba con otro nombre, promoción, profesión o ciudad.</p>
          )}
        </div>
      )}
    </div>
  );
}
