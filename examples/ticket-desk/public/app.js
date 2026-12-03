// The ticket desk's page.
//
// It talks only to the local server (../server.mjs), never to Journey Alerts directly,
// so the API key is never in the browser. The server's `/api/...` routes do the work, and
// `/api/stream` pushes events and the API log to this page as they happen.

const NAMES = ["Alex Morgan", "Sam Clarke", "Jordan Hughes", "Riley Patel", "Casey Wright", "Morgan Khan", "Taylor Edwards", "Jamie Singh", "Robin Brooks", "Avery Reed"];
const MODE_NAMES = { RAIL: "Rail", SUBWAY: "Metro", TRAM: "Tram", MONORAIL: "Monorail", BUS: "Bus", COACH: "Coach", FERRY: "Ferry", FUNICULAR: "Funicular", GONDOLA: "Cable car" };
/** Events about a whole journey. Every other event is about one leg. */
const JOURNEY_TYPES = new Set([
  "journeycreate", "journeyupdate",
  "journeysummary", "journeydepart", "journeydeparted_5",
  "journeyarrived_2", "journeyarrived_10",
  "journeyhealthcheck", "journeyhealthcheck_update",
]);

const state = {
  status: null,
  from: null,
  to: null,
  options: [],
  selected: null,
  tickets: new Map(),
  open: new Set(),
  openLegs: new Set(),
  events: {},
  traces: [],
  dockOpen: false,
  expandedTraces: new Set(),
  consoleScroll: 0,
  consoleHeight: 0,
  logClearedAt: "",
  loadingHistory: new Set(),
  buying: false,
  seen: {},
  removed: new Set(),
  recent: [],
  // Events for a journey this page does not know yet. journeycreate can arrive before the
  // answer to the purchase that registered the journey.
  pending: {},
};

const $ = (id) => document.getElementById(id);

// --- What this page remembers between visits ----------------------------------------------
//
// Kept in the browser, apart for each environment and region, so that test tickets and
// production tickets never mix.

let storagePrefix = "ja-desk:";
const store = {
  get(name, fallback) {
    try {
      return JSON.parse(localStorage.getItem(storagePrefix + name)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(name, value) {
    try {
      localStorage.setItem(storagePrefix + name, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

function saveTickets() {
  const list = [...state.tickets.values()]
    .filter((ticket) => !ticket.recording)
    .map(({ historyLoaded, historyError, now, ...ticket }) => ticket);
  store.set("tickets", list);
}

function saveTraces() {
  let slim = state.traces.slice(0, 200);
  while (slim.length && !store.set("traces", slim)) {
    if (slim.length === 1) return;
    slim = slim.slice(0, Math.ceil(slim.length / 2));
  }
}

function saveConsole() {
  store.set("console", {
    open: state.dockOpen,
    scroll: state.consoleScroll,
    height: state.consoleHeight,
    clearedAt: state.logClearedAt || "",
    expanded: [...state.expandedTraces],
  });
}

function rememberPlace(place) {
  state.recent = [place, ...state.recent.filter((item) => item.id !== place.id)].slice(0, 8);
  store.set("places", state.recent);
  store.set("route", { from: state.from, to: state.to });
}

// --- Dates and times, shown as the clock reads in the region ------------------------------

function format(iso, options, timeZone) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: timeZone || state.status?.timeZone }).format(date);
}
const clock = (iso, timeZone) => format(iso, { hour: "2-digit", minute: "2-digit" }, timeZone);
const dayBit = (iso, timeZone) => format(iso, { day: "numeric", month: "short" }, timeZone);
const whenLabel = (iso, timeZone) => format(iso, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, timeZone);

/** Now, as a value for the date and time field: the clock in the region, not in the browser. */
function nowLocal() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: state.status?.timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// --- Small helpers ------------------------------------------------------------------------

function chevron(on) {
  const span = document.createElement("span");
  span.className = `chevron${on ? " on" : ""}`;
  span.textContent = "▸";
  span.setAttribute("aria-hidden", "true");
  return span;
}

function showError(message) {
  const el = $("form-error");
  el.hidden = !message;
  el.textContent = message || "";
}

async function api(path, body) {
  const options = body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(path, options);
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error || "That did not work.");
  return answer;
}

const modeName = (mode) => MODE_NAMES[mode] || (mode ? mode.charAt(0) + mode.slice(1).toLowerCase() : "");
/** A leg's kind of transport and line, such as "Metro 14". Long line names are ids, not names, and are left out. */
const serviceName = (leg) => [modeName(leg.mode), leg.line && leg.line.length <= 5 ? leg.line : ""].filter(Boolean).join(" ");
const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)];

// --- The header: is the desk ready, and what is it connected to? ---------------------------

function renderStatus() {
  const status = state.status;
  if (!status) return;
  const setup = $("setup");
  const mode = $("mode");
  const pill = $("pill");
  $("where").textContent = `${status.environment === "production" ? "Production" : "Test environment"} · ${status.region}`;
  $("where").hidden = false;

  setup.hidden = status.ready;
  if (!status.ready) setup.textContent = status.problem || "Starting…";

  const notes = [];
  if (status.ready && !status.monitored) notes.push("Journeys registered in the test environment are not monitored, so no live events arrive. Play a recording to see some.");
  if (status.ready && status.messaging) notes.push(`This key registers journeys on ${status.platform}: the address you enter is messaged in production. Use your own.`);
  mode.hidden = notes.length === 0;
  mode.textContent = notes.join(" ");
  mode.classList.toggle("warn", Boolean(status.ready && status.messaging)); // red only when someone could be messaged

  pill.hidden = !status.ready;
  if (status.ready) {
    pill.classList.toggle("warn", !status.listening);
    $("pill-text").textContent = status.listening ? "Subscribed to events" : "Events reconnecting";
  }

  $("when-caption").textContent = `Leaving (time in ${status.timeZone})`;
  const caption = $("passenger-caption");
  const input = $("passenger");
  if (status.messaging) {
    caption.textContent = "Send messages to";
    if (NAMES.includes(input.value)) input.value = "";
    input.placeholder = "447700900123";
    input.autocomplete = "tel";
  }
  $("find").disabled = !status.ready;

  const samples = $("samples");
  samples.innerHTML = "";
  for (const recording of status.recordings || []) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost";
    button.textContent = recording.title;
    button.addEventListener("click", () => playRecording(recording.id, button));
    samples.append(button);
  }
}

// --- Search: stops, then journeys ---------------------------------------------------------

function placeLabel(place) {
  const kinds = (place.modes || []).map(modeName).filter(Boolean).join(", ");
  return [place.name, place.code && place.code.length <= 4 ? `(${place.code})` : "", kinds && `· ${kinds}`].filter(Boolean).join(" ");
}

function recentPlaces(text) {
  const needle = text.trim().toLowerCase();
  return state.recent.filter((place) => !needle || place.name.toLowerCase().includes(needle));
}

function bindStop(inputId, listId, which) {
  const input = $(inputId);
  const list = $(listId);
  let items = [];
  let timer;
  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
  };
  const choose = (item) => {
    state[which] = item;
    input.value = item.name;
    rememberPlace(item);
    close();
  };
  const open = (next) => {
    items = next;
    list.innerHTML = "";
    if (!items.length) return close();
    for (const item of items) {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = placeLabel(item);
      button.addEventListener("mousedown", (event) => {
        event.preventDefault();
        choose(item);
      });
      li.append(button);
      list.append(li);
    }
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  };
  input.addEventListener("focus", () => open(recentPlaces(input.value)));
  input.addEventListener("input", () => {
    state[which] = null;
    clearTimeout(timer);
    const text = input.value.trim();
    open(recentPlaces(text));
    if (text.length < 3 || !state.status?.ready) return;
    // Each search is a request to the journey planner, so wait until the typing pauses.
    timer = setTimeout(async () => {
      try {
        const body = await api(`/api/stops?q=${encodeURIComponent(text)}`);
        if (document.activeElement === input && input.value.trim() === text && body.stops?.length) open(body.stops);
      } catch {
        // Keep the short list.
      }
    }, 400);
  });
  input.addEventListener("blur", () => setTimeout(close, 120));
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
    if (event.key === "Enter" && !list.hidden && items[0]) {
      event.preventDefault();
      choose(items[0]);
    }
  });
}

function renderOptions() {
  const scroller = document.querySelector("section.card");
  const scroll = scroller?.scrollTop ?? 0;
  const list = $("train-list");
  list.innerHTML = "";
  for (const option of state.options) {
    const selected = option.id === state.selected;
    const card = document.createElement("div");
    card.className = `train${selected ? " selected" : ""}`;
    const late = option.expectedDepart && option.expectedDepart !== option.depart ? `, expected ${clock(option.expectedDepart)}` : "";
    const name = `${clock(option.depart)}${late} from ${option.from} to ${option.to}, arriving ${clock(option.arrive)}${option.changes ? `, ${option.changes} change${option.changes > 1 ? "s" : ""}` : ""}${option.operator ? `, ${option.operator}` : ""}`;
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-pressed", String(selected));
    card.setAttribute("aria-label", name);
    const choose = () => {
      state.selected = option.id;
      renderOptions();
    };
    card.addEventListener("click", choose);
    card.addEventListener("keydown", (event) => {
      if (event.target === card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        choose();
      }
    });
    option.legs.forEach((leg, index) => {
      if (index > 0) {
        const change = document.createElement("small");
        change.className = "change";
        change.textContent = `Change at ${option.legs[index - 1].to}`;
        card.append(change);
      }
      const bit = document.createElement("span");
      bit.className = "service";
      const time = document.createElement("time");
      time.textContent = clock(leg.depart);
      if (leg.expectedDepart && leg.expectedDepart !== leg.depart) {
        const expected = document.createElement("small");
        expected.className = "expected";
        expected.textContent = `Expected ${clock(leg.expectedDepart)}`;
        time.append(expected);
      }
      const span = document.createElement("span");
      const title = document.createElement("strong");
      const towards = document.createElement("span");
      towards.className = "towards";
      towards.textContent = "Towards ";
      title.append(towards, document.createTextNode(leg.headsign || leg.to));
      const small = document.createElement("small");
      small.textContent = [serviceName(leg), leg.operator, `arrives ${leg.to} ${clock(leg.arrive)}`].filter(Boolean).join(" · ");
      span.append(title, small);
      bit.append(time, span);
      card.append(bit);
    });
    if (selected) {
      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "buy";
      buy.textContent = state.buying ? "Registering…" : "Simulate purchase";
      buy.setAttribute("aria-label", `Simulate purchase: ${name}`);
      buy.disabled = state.buying;
      buy.addEventListener("click", (event) => {
        event.stopPropagation();
        purchaseSelected();
      });
      card.append(buy);
    }
    list.append(card);
  }
  if (scroller) scroller.scrollTop = scroll;
}

async function purchaseSelected() {
  showError("");
  if (!state.selected || state.buying) return;
  state.buying = true;
  renderOptions();
  try {
    const body = await api("/api/purchase", { optionId: state.selected, passenger: $("passenger").value });
    remember(body.journey);
    // The next sale is for someone else, unless you type a name of your own.
    if (!state.status?.messaging) $("passenger").value = randomName();
  } catch (error) {
    showError(error.message);
  } finally {
    state.buying = false;
    renderOptions();
  }
}

// --- Tickets: one row for each journey registered -----------------------------------------

function storeEvents(journeyId, items) {
  const list = state.events[journeyId] || [];
  for (const item of items) {
    if (!item?.id || list.some((existing) => existing.id === item.id)) continue;
    list.push(item);
  }
  list.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  state.events[journeyId] = list.slice(-80);
  return state.events[journeyId];
}

function hasUnseen(journeyId) {
  const seen = new Set(state.seen[journeyId] || []);
  return (state.events[journeyId] || []).some((event) => event.source === "live" && event.id && !seen.has(event.id));
}

function noteSeen(journeyId) {
  state.seen[journeyId] = (state.events[journeyId] || []).filter((event) => event.source === "live" && event.id).map((event) => event.id);
  store.set("seen", state.seen);
}

function legsOf(ticket) {
  if (ticket.legs?.length) return [...ticket.legs].sort((a, b) => a.index - b.index);
  return [{ index: 0, from: ticket.from, to: ticket.to, depart: ticket.depart, arrive: ticket.arrive, operator: ticket.operator, headsign: ticket.to }];
}

function isJourneyEvent(item) {
  const type = item.type || item.raw?.["detail-type"];
  if (JOURNEY_TYPES.has(type)) return true;
  return Boolean(item.raw?.detail?.journeyLegs);
}

function legIndexOf(item, ticket) {
  if (Number.isInteger(item.legIndex)) return item.legIndex;
  const fromRaw = item.raw?.detail?.trigger?.legIndex;
  if (Number.isInteger(fromRaw)) return fromRaw;
  const legId = item.legId || item.raw?.detail?.journeyId;
  const found = ticket.legs?.find((leg) => leg.legId && leg.legId === legId);
  return found ? found.index : 0;
}

function isFinished(ticket) {
  const events = state.events[ticket.journeyId] || [];
  if (events.some((event) => event.type === "journeyarrived_2" || event.type === "journeyarrived_10")) return true;
  const last = legsOf(ticket).at(-1);
  if (last && events.some((event) => (event.type === "journeyarrive" || event.type === "legarrive") && legIndexOf(event, ticket) === last.index)) return true;
  const arrive = ticket.now?.arrive || last?.arrive || ticket.arrive;
  const at = arrive ? new Date(arrive).getTime() : 0;
  return Boolean(at && at < Date.now());
}

function phase(ticket) {
  if (ticket.recording) return "recording";
  if (ticket.muted) return "muted";
  if (isFinished(ticket)) return "finished";
  return state.status?.monitored ? "watching" : "registered";
}

const PHASE_LABELS = { watching: "Watching", registered: "Registered", finished: "Finished", muted: "Notifications off", recording: "Recording" };

function eventLine(item) {
  return item.passenger || [item.moment, item.reason].filter(Boolean).join(" — ");
}

function renderDesk(anchorId) {
  const scroller = document.querySelector("section.tickets");
  const kept = scroller?.scrollTop ?? 0;
  let pin = null;
  if (anchorId && scroller) {
    const current = scroller.querySelector(`[data-id="${CSS.escape(anchorId)}"]`);
    if (current) pin = current.getBoundingClientRect().top;
  }
  const desk = $("desk");
  const tickets = [...state.tickets.values()].sort((a, b) => Number(Boolean(b.recording)) - Number(Boolean(a.recording)) || String(b.depart).localeCompare(String(a.depart)));
  const watching = tickets.filter((ticket) => phase(ticket) === "watching").length;
  $("ticket-count").textContent = watching ? `${watching} watching` : "";
  $("desk-empty").hidden = tickets.length > 0;
  desk.innerHTML = "";
  for (const ticket of tickets) {
    const zone = ticket.timeZone;
    const state_ = phase(ticket);
    const wrap = document.createElement("article");
    wrap.className = "ticket";
    wrap.dataset.id = ticket.journeyId;
    const line = document.createElement("div");
    line.className = `ticket-line${hasUnseen(ticket.journeyId) ? " unseen" : ""}`;
    const row = document.createElement("button");
    row.type = "button";
    row.className = "ticket-row";
    const time = document.createElement("time");
    const date = document.createElement("span");
    date.className = "date";
    date.textContent = dayBit(ticket.depart, zone);
    const hm = document.createElement("span");
    hm.textContent = clock(ticket.depart, zone);
    time.append(date, hm);
    const mid = document.createElement("span");
    const route = document.createElement("strong");
    route.textContent = `${ticket.from} → ${ticket.to}`;
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = ` ${[ticket.passenger, ticket.bookingRef].filter(Boolean).join(" · ")}`;
    mid.append(route, who);
    const badge = document.createElement("span");
    badge.className = `badge ${state_}`;
    badge.textContent = PHASE_LABELS[state_];
    row.append(chevron(state.open.has(ticket.journeyId)), time, mid, badge);
    row.addEventListener("click", () => toggleTicket(ticket.journeyId));
    line.append(row);
    if (state_ === "watching" || state_ === "registered") {
      const mute = document.createElement("button");
      mute.type = "button";
      mute.className = "ghost";
      mute.textContent = "Stop notifications";
      mute.title = "updateJourneyNotification: the journey stays registered, and its events stop";
      mute.addEventListener("click", () => setNotifications(ticket, false, mute));
      line.append(mute);
    }
    if (state_ === "muted" && !isFinished(ticket)) {
      const unmute = document.createElement("button");
      unmute.type = "button";
      unmute.className = "ghost";
      unmute.textContent = "Restart notifications";
      unmute.addEventListener("click", () => setNotifications(ticket, true, unmute));
      line.append(unmute);
    }
    const bin = document.createElement("button");
    bin.type = "button";
    bin.className = "bin";
    bin.title = ticket.recording ? "Clear this recording" : "Refund: remove the journey from Journey Alerts (deleteJourney)";
    bin.setAttribute("aria-label", ticket.recording ? "Clear this recording" : "Remove this journey");
    bin.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2.5h4l.5 1H13v1.2H3V3.5h2.5l.5-1zM4.2 6h7.6l-.6 8H4.8l-.6-8z" fill="currentColor"/></svg>`;
    bin.addEventListener("click", () => removeTicket(ticket, bin));
    line.append(bin);
    wrap.append(line);
    if (state.open.has(ticket.journeyId)) wrap.append(revealWrap(ticketBody(ticket), state.animateTicket === ticket.journeyId));
    desk.append(wrap);
  }
  if (!scroller) return;
  if (pin != null) {
    const next = scroller.querySelector(`[data-id="${CSS.escape(anchorId)}"]`);
    if (next) scroller.scrollTop += next.getBoundingClientRect().top - pin;
  } else {
    scroller.scrollTop = kept;
  }
  armReveals();
}

function revealWrap(node, animate) {
  const reveal = document.createElement("div");
  reveal.className = animate ? "reveal" : "reveal open";
  if (animate) reveal.dataset.animate = "in";
  const inner = document.createElement("div");
  inner.className = "reveal-inner";
  inner.append(node);
  reveal.append(inner);
  return reveal;
}

function armReveals() {
  state.animateTicket = null;
  state.animateLeg = null;
  requestAnimationFrame(() => {
    document.querySelectorAll('.reveal[data-animate="in"]').forEach((el) => el.classList.add("open"));
  });
}

function collapse(el) {
  return new Promise((resolve) => {
    if (!el?.classList?.contains("open")) return resolve();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      el.removeEventListener("transitionend", onEnd);
      resolve();
    };
    const onEnd = (event) => {
      if (event.target === el && event.propertyName === "grid-template-rows") finish();
    };
    el.addEventListener("transitionend", onEnd);
    el.classList.remove("open");
    setTimeout(finish, 380);
  });
}

function blockLabel(text) {
  const label = document.createElement("p");
  label.className = "block-label";
  label.textContent = text;
  return label;
}

function ticketBody(ticket) {
  const zone = ticket.timeZone;
  const body = document.createElement("div");
  body.className = "ticket-body";
  const meta = document.createElement("p");
  meta.className = "meta";
  if (ticket.recording) {
    meta.textContent = "A recording of real events, played from examples/events. Nothing was registered.";
  } else {
    meta.textContent = [ticket.operator, whenLabel(ticket.depart, zone), ticket.customerId && `userChannelId ${ticket.customerId}`, ticket.matched === false && "no service matched: check tripId in journeyStatus"].filter(Boolean).join(" · ");
  }
  body.append(meta);
  if (ticket.now) {
    const now = document.createElement("p");
    now.className = "meta";
    const late = ticket.now.cancelled ? "Service cancelled" : ticket.now.late > 0 ? `${ticket.now.late} min late` : ticket.now.delayed ? "Delayed, no new time" : "On time";
    now.textContent = `Latest status: ${late}, arrives ${clock(ticket.now.arrive, zone) || "—"}.`;
    body.append(now);
  }
  if (ticket.historyError) {
    const failed = document.createElement("p");
    failed.className = "meta";
    failed.textContent = `The journey's history could not be read: ${ticket.historyError}`;
    body.append(failed);
  }
  if (state.loadingHistory.has(ticket.journeyId)) {
    const waiting = document.createElement("p");
    waiting.className = "meta";
    waiting.textContent = "Reading the journey's history…";
    body.append(waiting);
  }
  const events = state.events[ticket.journeyId] || [];
  body.append(blockLabel("Journey"));
  body.append(eventList(events.filter(isJourneyEvent), ticket));
  for (const leg of legsOf(ticket)) {
    const key = `${ticket.journeyId}:${leg.index}`;
    const legEvents = events.filter((item) => !isJourneyEvent(item) && legIndexOf(item, ticket) === leg.index);
    const legOpen = state.openLegs.has(key);
    const header = document.createElement("button");
    header.type = "button";
    header.className = "leg-row";
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = `${clock(leg.depart, zone)} ${leg.from} → ${leg.to}${legEvents.length ? `  (${legEvents.length})` : ""}`;
    const sub = document.createElement("small");
    sub.textContent = [serviceName(leg), leg.headsign && leg.headsign !== leg.to ? `towards ${leg.headsign}` : "", leg.operator].filter(Boolean).join(" · ");
    copy.append(title, sub);
    header.append(chevron(legOpen), copy);
    const legBlock = document.createElement("div");
    legBlock.className = "leg";
    legBlock.append(header);
    header.addEventListener("click", async () => {
      if (state.openLegs.has(key)) {
        await collapse(header.nextElementSibling);
        state.openLegs.delete(key);
      } else {
        state.openLegs.add(key);
        state.animateLeg = key;
      }
      renderDesk(ticket.journeyId);
    });
    if (legOpen) legBlock.append(revealWrap(eventList(legEvents, ticket), state.animateLeg === key));
    body.append(legBlock);
  }
  return body;
}

function eventList(events, ticket) {
  const list = document.createElement("ul");
  list.className = "events";
  for (const item of events) {
    const li = document.createElement("li");
    li.className = "event-row";
    const button = document.createElement("button");
    button.type = "button";
    const live = item.source === "live";
    button.className = `event ${live ? "from-live" : "from-status"}`;
    button.title = live ? "Show this event in the API log" : "Show the journeyStatus request in the API log";
    const time = document.createElement("time");
    time.textContent = clock(item.at, ticket.timeZone);
    const text = document.createElement("div");
    const kind = document.createElement("strong");
    kind.className = "detail-type";
    kind.textContent = item.type || item.raw?.["detail-type"] || "event";
    const tag = document.createElement("span");
    tag.className = live ? "tag live" : "tag status";
    tag.textContent = live ? (ticket.recording ? "Recorded" : "Live") : "Status";
    tag.title = live ? (ticket.recording ? "Played from a sample file" : "Received from the Events API") : "Read back from the journey's status history";
    const sentence = document.createElement("span");
    sentence.textContent = eventLine(item);
    text.append(kind, tag, sentence);
    button.append(time, text);
    button.addEventListener("click", () => showInConsole(item, ticket.journeyId));
    li.append(button);
    list.append(li);
  }
  return list;
}

async function toggleTicket(journeyId) {
  if (state.open.has(journeyId)) {
    await collapse(document.querySelector(`[data-id="${CSS.escape(journeyId)}"] .reveal`));
    state.open.delete(journeyId);
    renderDesk(journeyId);
    return;
  }
  const previous = [...state.open][0];
  if (previous && previous !== journeyId) await collapse(document.querySelector(`[data-id="${CSS.escape(previous)}"] .reveal`));
  openTicket(journeyId);
  noteSeen(journeyId);
  state.animateTicket = journeyId;
  const ticket = state.tickets.get(journeyId);
  if (ticket && !(state.events[journeyId] || []).length) await loadHistory(ticket);
  else renderDesk(journeyId);
}

/** Reads a journey's status and fills in what happened while this page was not listening. */
async function loadHistory(ticket) {
  if (ticket.recording || !state.status?.ready || state.loadingHistory.has(ticket.journeyId) || ticket.historyLoaded) return renderDesk();
  state.loadingHistory.add(ticket.journeyId);
  renderDesk();
  try {
    const body = await api("/api/history", { journeyId: ticket.journeyId, userId: ticket.userId, legId: ticket.legIds?.[0] });
    if (body.userId) ticket.userId = body.userId;
    ticket.muted = Boolean(body.muted);
    ticket.matched = body.matched;
    if (body.now) ticket.now = body.now;
    if (body.legs?.length) {
      ticket.legs = body.legs.map((leg) => {
        const previous = ticket.legs?.find((item) => item.index === leg.index);
        return { ...previous, ...leg, operator: previous?.operator || "", headsign: previous?.headsign || leg.to };
      });
    }
    ticket.historyLoaded = true;
    ticket.historyError = "";
    saveTickets();
    const statusTraceId = state.traces.find((entry) => entry.label === "Read journey history" && entry.request?.variables?.journeyId === ticket.journeyId)?.id;
    const live = (state.events[ticket.journeyId] || []).filter((event) => event.source === "live");
    const liveIds = new Set(live.map((event) => event.id));
    const fromStatus = (body.events || []).filter((event) => !liveIds.has(event.id)).map((event) => ({ ...event, source: "status", statusTraceId }));
    state.events[ticket.journeyId] = [...fromStatus, ...live].sort((a, b) => String(a.at).localeCompare(String(b.at)));
  } catch (error) {
    ticket.historyError = error.message;
  } finally {
    state.loadingHistory.delete(ticket.journeyId);
    renderDesk();
  }
}

/** Opens a ticket, with its legs open too, so that its events are in view as they arrive. */
function openTicket(journeyId) {
  state.open.clear();
  state.open.add(journeyId);
  const ticket = state.tickets.get(journeyId);
  if (ticket) for (const leg of legsOf(ticket)) state.openLegs.add(`${journeyId}:${leg.index}`);
}

function remember(journey) {
  const existing = state.tickets.get(journey.journeyId) || {};
  state.tickets.set(journey.journeyId, { ...existing, ...journey });
  state.removed.delete(journey.journeyId);
  if (state.pending[journey.journeyId]) {
    storeEvents(journey.journeyId, state.pending[journey.journeyId]);
    delete state.pending[journey.journeyId];
  }
  saveTickets();
  openTicket(journey.journeyId);
  renderDesk(journey.journeyId);
}

function forget(journeyId) {
  state.tickets.delete(journeyId);
  delete state.events[journeyId];
  delete state.seen[journeyId];
  state.open.delete(journeyId);
  saveTickets();
  store.set("seen", state.seen);
  renderDesk();
}

/** A button that asks to be pressed twice. */
function confirmed(button, question) {
  if (button.dataset.confirm === "yes") return true;
  const label = button.textContent;
  const html = button.innerHTML;
  button.dataset.confirm = "yes";
  button.classList.add("danger");
  button.textContent = question;
  setTimeout(() => {
    if (!button.isConnected || button.dataset.confirm !== "yes") return;
    button.dataset.confirm = "";
    button.classList.remove("danger");
    if (html !== label) button.innerHTML = html;
    else button.textContent = label;
  }, 4000);
  return false;
}

async function removeTicket(ticket, button) {
  if (ticket.recording) return forget(ticket.journeyId);
  if (!confirmed(button, "Remove the journey?")) return;
  button.disabled = true;
  try {
    await api("/api/remove", { journeyId: ticket.journeyId, legId: ticket.legIds?.[0] });
  } catch (error) {
    // Already gone from Journey Alerts, or the request failed. The row is still removed here.
    console.warn(error.message);
  }
  state.removed.add(ticket.journeyId);
  store.set("removed", [...state.removed]);
  forget(ticket.journeyId);
}

async function setNotifications(ticket, notification, button) {
  if (!notification && !confirmed(button, "Stop its events?")) return;
  button.disabled = true;
  try {
    await api("/api/notifications", { journeyId: ticket.journeyId, legId: ticket.legIds?.[0], notification });
    ticket.muted = !notification;
    saveTickets();
    renderDesk();
  } catch (error) {
    button.disabled = false;
    button.textContent = error.message;
  }
}

async function playRecording(id, button) {
  button.disabled = true;
  delete state.events[`recording-${id}`];
  try {
    await api("/api/recording", { recording: id });
  } catch (error) {
    showError(error.message);
  } finally {
    setTimeout(() => { button.disabled = false; }, 4000);
  }
}

// --- The API log: every request the server made, and every event it received ---------------

function traceApi(trace) {
  const host = trace.host || "";
  if (trace.kind === "event" || host.startsWith("events.") || trace.endpoint === "Events") return "events";
  if (host.startsWith("planner.") || trace.endpoint === "Journey planner") return "planner";
  return "graphql";
}

function setDock(open) {
  state.dockOpen = open;
  $("dock").classList.toggle("open", open);
  $("dock-toggle").setAttribute("aria-expanded", String(open));
  $("dock-chevron").classList.toggle("on", open);
  saveConsole();
}

function showInConsole(item, journeyId) {
  const trace = item.source === "live"
    ? state.traces.find((entry) => entry.kind === "event" && entry.event?.id === (item.eventId || item.raw?.id))
    : state.traces.find((entry) => entry.id === item.statusTraceId)
      || state.traces.find((entry) => entry.label === "Read journey history" && entry.request?.variables?.journeyId === journeyId);
  if (!trace) return;
  state.highlightTraceId = trace.id;
  state.expandedTraces.add(trace.id);
  state.consoleScrollingTo = true;
  setDock(true);
  renderTraces();
  const match = document.querySelector(`[data-trace-id="${CSS.escape(trace.id)}"]`);
  const scroller = $("traces");
  if (match && scroller) {
    const top = scroller.scrollTop + match.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8;
    scroller.scrollTo({ top, behavior: "smooth" });
    state.consoleScroll = top;
  }
  state.consoleScrollingTo = false;
  saveConsole();
}

async function copyJson(value, button) {
  const text = JSON.stringify(value, null, 2);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  const previous = button.textContent;
  button.textContent = "Copied";
  setTimeout(() => { button.textContent = previous; }, 1200);
}

function jsonKey(key) {
  const span = document.createElement("span");
  span.className = "json-key";
  span.textContent = String(key);
  return span;
}

function jsonNode(value, key, open) {
  const complex = value !== null && typeof value === "object";
  const row = document.createElement("div");
  row.className = "json-row";
  if (!complex) {
    const line = document.createElement("div");
    line.className = "json-line";
    if (key !== undefined) line.append(jsonKey(key), document.createTextNode(": "));
    const shown = document.createElement("span");
    shown.className = `json-${typeof value}`;
    shown.textContent = typeof value === "string" ? JSON.stringify(value) : String(value);
    line.append(shown);
    row.append(line);
    return row;
  }
  const entries = Array.isArray(value) ? value.map((item, index) => [index, item]) : Object.entries(value);
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "json-toggle";
  const summary = document.createElement("span");
  summary.className = "json-summary";
  summary.textContent = Array.isArray(value) ? `Array(${entries.length})` : `Object(${entries.length})`;
  toggle.append(chevron(open));
  if (key !== undefined) toggle.append(jsonKey(key), document.createTextNode(": "));
  toggle.append(summary);
  const kids = document.createElement("div");
  kids.className = open ? "json-kids open" : "json-kids";
  const inner = document.createElement("div");
  inner.className = "json-kids-inner";
  // Build what is inside only when it is first opened: a status can hold a great deal.
  let built = false;
  const build = () => {
    if (built) return;
    built = true;
    for (const [childKey, child] of entries) inner.append(jsonNode(child, childKey, false));
  };
  if (open) build();
  kids.append(inner);
  toggle.addEventListener("click", () => {
    build();
    kids.classList.toggle("open");
    toggle.querySelector(".chevron")?.classList.toggle("on", kids.classList.contains("open"));
  });
  row.append(toggle, kids);
  return row;
}

function renderTraces() {
  const root = $("traces");
  $("dock-count").textContent = String(state.traces.length);
  root.innerHTML = "";
  if (!state.dockOpen) return;
  if (!state.traces.length) {
    const empty = document.createElement("p");
    empty.className = "log-empty";
    empty.textContent = "No requests yet.";
    root.append(empty);
    return;
  }
  for (const trace of state.traces) {
    const wrap = document.createElement("div");
    wrap.className = `trace${trace.ok ? "" : " failed"}`;
    wrap.dataset.traceId = trace.id;
    if (state.expandedTraces.has(trace.id) || trace.id === state.highlightTraceId) wrap.classList.add("open");
    if (trace.id === state.highlightTraceId) wrap.classList.add("hit");
    const head = document.createElement("div");
    head.className = "trace-head";
    const kind = traceApi(trace);
    wrap.classList.add(`api-${kind}`);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "trace-toggle";
    const mark = document.createElement("span");
    mark.className = "api-mark";
    mark.textContent = { graphql: "GraphQL", planner: "Planner", events: "Events" }[kind];
    const timing = trace.ms != null ? `  ·  ${trace.ms} ms` : "";
    button.append(chevron(wrap.classList.contains("open")), mark, ` ${format(trace.at, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}  ${trace.label}  ·  ${trace.ok ? "OK" : "Failed"}${timing}`);
    const body = trace.kind === "event"
      ? { ...(trace.duplicate ? { duplicate: true } : {}), ...(trace.socketMessage || { event: trace.event }) }
      : { headers: trace.headers, request: trace.request, response: trace.response, httpStatus: trace.httpStatus, ms: trace.ms };
    const tree = document.createElement("div");
    tree.className = "json";
    const treeInner = document.createElement("div");
    treeInner.className = "json-root";
    let built = false;
    const build = () => {
      if (built) return;
      built = true;
      treeInner.append(jsonNode(body, undefined, true));
    };
    if (wrap.classList.contains("open")) build();
    button.addEventListener("click", () => {
      build();
      wrap.classList.toggle("open");
      button.querySelector(".chevron")?.classList.toggle("on", wrap.classList.contains("open"));
      if (wrap.classList.contains("open")) state.expandedTraces.add(trace.id);
      else state.expandedTraces.delete(trace.id);
      saveConsole();
    });
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy";
    copy.textContent = "Copy";
    copy.addEventListener("click", () => copyJson(body, copy));
    tree.append(treeInner);
    head.append(button, copy);
    wrap.append(head, tree);
    root.append(wrap);
  }
  if (!state.consoleScrollingTo) root.scrollTop = state.consoleScroll || 0;
}

// --- Wiring -------------------------------------------------------------------------------

bindStop("from-input", "from-list", "from");
bindStop("to-input", "to-list", "to");

$("ticket-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  showError("");
  if (!state.from?.id || state.from.name !== $("from-input").value) return showError("Choose where the journey starts from the list.");
  if (!state.to?.id || state.to.name !== $("to-input").value) return showError("Choose where the journey ends from the list.");
  if (!state.status?.messaging && !$("passenger").value.trim()) $("passenger").value = randomName();
  const button = $("find");
  button.disabled = true;
  button.textContent = "Searching…";
  try {
    const body = await api("/api/journeys/find", { from: state.from.id, to: state.to.id, when: $("when").value });
    state.options = body.journeys;
    state.selected = null; // nothing is bought until a journey is chosen
    if (!body.journeys.length) showError("No journeys were found from that time.");
    renderOptions();
  } catch (error) {
    showError(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Find journeys";
  }
});

$("dock-toggle").addEventListener("click", () => {
  setDock(!state.dockOpen);
  renderTraces();
});

$("dock-clear").addEventListener("click", () => {
  state.traces = [];
  state.expandedTraces.clear();
  state.highlightTraceId = null;
  state.consoleScroll = 0;
  state.logClearedAt = new Date().toISOString();
  saveTraces();
  saveConsole();
  renderTraces();
});

$("dock-top").addEventListener("click", () => {
  if (!state.dockOpen) setDock(true);
  const scroller = $("traces");
  state.consoleScrollingTo = true;
  scroller.scrollTo({ top: 0, behavior: "smooth" });
  state.consoleScroll = 0;
  state.consoleScrollingTo = false;
  saveConsole();
});

$("dock-resize").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  if (!state.dockOpen) setDock(true);
  const startY = event.clientY;
  const start = state.consoleHeight || $("traces").getBoundingClientRect().height || 240;
  document.documentElement.classList.add("resizing");
  const move = (pointer) => {
    const next = Math.min(window.innerHeight * 0.8, Math.max(96, start + startY - pointer.clientY));
    state.consoleHeight = next;
    document.documentElement.style.setProperty("--console-height", `${next}px`);
  };
  const stop = () => {
    document.documentElement.classList.remove("resizing");
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    saveConsole();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
});

$("traces").addEventListener("scroll", () => {
  if (state.consoleScrollingTo) return;
  state.consoleScroll = $("traces").scrollTop;
  saveConsole();
});

/** The stream from the server: events, new tickets, and entries for the API log. */
function listen() {
  const stream = new EventSource("/api/stream");
  stream.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.type === "connection" && state.status) {
      state.status.listening = message.listening;
      renderStatus();
    } else if (message.type === "journey") {
      remember(message.journey);
    } else if (message.type === "news") {
      if (!state.tickets.has(message.journeyId)) {
        if (!state.removed.has(message.journeyId)) (state.pending[message.journeyId] ??= []).push({ ...message.item, source: "live" });
        return;
      }
      storeEvents(message.journeyId, [{ ...message.item, source: "live" }]);
      if (state.open.has(message.journeyId)) noteSeen(message.journeyId);
      renderDesk();
    } else if (message.type === "removed") {
      if (state.tickets.has(message.journeyId)) forget(message.journeyId);
    } else if (message.type === "trace") {
      if (state.logClearedAt && message.trace.at <= state.logClearedAt) return;
      if (!state.traces.some((trace) => trace.id === message.trace.id)) state.traces.unshift(message.trace);
      saveTraces();
      renderTraces();
    }
  };
}

// --- Start --------------------------------------------------------------------------------

async function waitUntilReady() {
  // The server checks the key when it starts. Give it a moment if the page got here first.
  for (let attempt = 0; attempt < 30; attempt++) {
    state.status = await api("/api/status");
    renderStatus();
    if (state.status.ready || state.status.problem) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

await waitUntilReady();
storagePrefix = `ja-desk:${state.status.environment}:${state.status.region}:`;

state.recent = store.get("places", []);
state.seen = store.get("seen", {});
state.removed = new Set(store.get("removed", []));
const route = store.get("route", null);
if (route?.from?.id && route?.to?.id) {
  state.from = route.from;
  state.to = route.to;
  $("from-input").value = route.from.name;
  $("to-input").value = route.to.name;
}
$("when").value = nowLocal();

const consoleState = store.get("console", {});
state.dockOpen = Boolean(consoleState.open);
state.expandedTraces = new Set(consoleState.expanded || []);
state.consoleScroll = consoleState.scroll || 0;
state.consoleHeight = consoleState.height || 0;
state.logClearedAt = consoleState.clearedAt || "";
if (state.consoleHeight) document.documentElement.style.setProperty("--console-height", `${state.consoleHeight}px`);
state.traces = store.get("traces", []).filter((trace) => !state.logClearedAt || trace.at > state.logClearedAt);

for (const ticket of store.get("tickets", [])) state.tickets.set(ticket.journeyId, ticket);
const [journeyBody, traceBody] = await Promise.all([api("/api/journeys"), api("/api/traces")]);
for (const trace of [...(traceBody.traces || [])].reverse()) {
  if (state.logClearedAt && trace.at <= state.logClearedAt) continue;
  if (!state.traces.some((item) => item.id === trace.id)) state.traces.unshift(trace);
}
saveTraces();
for (const journey of journeyBody.journeys || []) {
  if (state.removed.has(journey.journeyId)) continue;
  state.tickets.set(journey.journeyId, { ...state.tickets.get(journey.journeyId), ...journey });
}
saveTickets();

if (state.dockOpen) setDock(true);
renderStatus();
renderDesk();
renderTraces();
listen();
for (const ticket of state.tickets.values()) {
  if (!ticket.muted || !isFinished(ticket)) await loadHistory(ticket);
}
