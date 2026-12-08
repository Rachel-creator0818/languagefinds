const root = document.querySelector<HTMLElement>("[data-directory]");
if (root) {
  const cards = [...root.querySelectorAll<HTMLElement>("[data-resource]")];
  const form = root.querySelector<HTMLFormElement>("[data-filters]");
  const count = root.querySelector<HTMLElement>("[data-count]");
  const empty = root.querySelector<HTMLElement>("[data-empty]");
  const clear = root.querySelector<HTMLButtonElement>("[data-clear]");
  const fields = ["q", "kind", "category", "language", "ui", "cost", "format"] as const;

  type State = Record<(typeof fields)[number], string>;

  function stateFromUrl(): State {
    const params = new URLSearchParams(location.search);
    return {
      q: params.get("q") ?? "",
      kind: params.get("kind") ?? "all",
      category: params.get("category") ?? "all",
      language: params.get("language") ?? "all",
      ui: params.get("ui") ?? "all",
      cost: params.get("cost") ?? "all",
      format: params.get("format") ?? "all",
    };
  }

  function hasToken(card: HTMLElement, name: string, value: string) {
    return (card.dataset[name] ?? "").split(/\s+/).filter(Boolean).includes(value);
  }

  function matches(card: HTMLElement, state: State) {
    if (state.q && !(card.dataset.search ?? "").toLowerCase().includes(state.q.toLowerCase())) return false;
    if (state.kind === "learn" && !hasToken(card, "kind", "learn")) return false;
    if (state.kind === "tools" && !hasToken(card, "kind", "tools")) return false;
    if (state.category !== "all" && !hasToken(card, "category", state.category)) return false;
    if (state.language !== "all" && !hasToken(card, "langs", state.language)) return false;
    if (state.ui !== "all" && !hasToken(card, "ui", state.ui)) return false;
    if (state.format !== "all" && !hasToken(card, "format", state.format)) return false;
    if (state.cost === "free-options" && !["free", "public"].includes(card.dataset.cost ?? "")) return false;
    if (["free", "public", "trial", "check"].includes(state.cost) && card.dataset.cost !== state.cost) return false;
    return true;
  }

  function writeForm(state: State) {
    if (!form) return;
    for (const field of fields) {
      const input = form.elements.namedItem(field);
      if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
        input.value = state[field];
      }
    }
  }

  function readForm(): State {
    const state = stateFromUrl();
    if (!form) return state;
    for (const field of fields) {
      const input = form.elements.namedItem(field);
      if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
        state[field] = input.value;
      }
    }
    return state;
  }

  function apply(state: State, updateUrl: boolean) {
    let visible = 0;
    for (const card of cards) {
      const show = matches(card, state);
      card.hidden = !show;
      if (show) visible += 1;
    }
    if (count) {
      const filtering = fields.some((field) => (field === "q" ? state.q : state[field] !== "all"));
      count.textContent = filtering ? `${visible} matching resources` : `${visible} resources`;
    }
    if (empty) empty.hidden = visible !== 0;
    if (updateUrl) {
      const params = new URLSearchParams();
      for (const field of fields) {
        const value = state[field];
        if (!value || value === "all") continue;
        params.set(field, value);
      }
      const query = params.toString();
      const next = `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
      history.replaceState(null, "", next);
    }
  }

  writeForm(stateFromUrl());
  apply(stateFromUrl(), false);
  form?.addEventListener("input", () => apply(readForm(), true));
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    apply(readForm(), true);
  });
  clear?.addEventListener("click", () => {
    const cleared: State = { q: "", kind: "all", category: "all", language: "all", ui: "all", cost: "all", format: "all" };
    writeForm(cleared);
    apply(cleared, true);
  });
}
