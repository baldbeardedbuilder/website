import { useEffect, useRef, useState } from 'preact/hooks';
import { browserToken, edgeApiConfigured, edgeFunctionUrl, edgeHeaders } from '../../lib/edge-api';
import { chicagoTime, chicagoToday } from '../../lib/accountability';

type Entry = { date: string; prayer_completed: boolean | null; steps: number | null; weight_lbs: number | string | null; updated_at?: string; cheers: number; messages: number };
type Message = { display_name: string; body: string; created_at: string };
type Cheer = { date: string; cheers: number; liked: boolean };
type IconName = 'prayer' | 'steps' | 'weight' | 'cheer';

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    prayer: 'M2.5 3.5c2-1 4-.8 5.5.5v9c-1.5-1.3-3.5-1.5-5.5-.5zM13.5 3.5c-2-1-4-.8-5.5.5v9c1.5-1.3 3.5-1.5 5.5-.5z',
    steps: 'M2.5 10.5c1-.2 1.8-1 2.2-2.1l1-2.4 2.1.5.1 2.1 3 1.1c1 .4 1.7 1.2 1.7 2.3v.5h-10z',
    weight: 'M4 3h8a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 12 13H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 3zm1.5 3a2.5 2.5 0 0 1 5 0M8 6l1-1',
    cheer: 'M2 14l3-8 5 5-8 3zm1.3-3.5 2.2 2.2M7 1v2m3-1-1 2m5 1h-2m-1 2 2 1m-1-6 1 1'
  };
  return <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d={paths[name]} /></svg>;
}

async function api<T>(action: string, options?: { body?: object; params?: Record<string, string> }): Promise<T> {
  const endpoint = edgeFunctionUrl('accountability');
  if (!endpoint || !edgeApiConfigured()) throw new Error('The tracker is not configured.');
  const query = new URLSearchParams({ action, ...options?.params });
  const response = await fetch(`${endpoint}?${query}`, {
    method: options?.body ? 'POST' : 'GET',
    headers: { ...edgeHeaders(), ...(options?.body ? { 'content-type': 'application/json' } : {}) },
    body: options?.body ? JSON.stringify(options.body) : undefined
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error ?? 'The tracker is not available right now.');
  }
  return response.json();
}

async function loadEntries(): Promise<Entry[]> {
  const entries: Entry[] = [];
  for (;;) {
    const page = await api<Entry[]>('feed', { params: { offset: String(entries.length) } });
    entries.push(...page);
    if (page.length < 100) return entries;
  }
}

function formatDay(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

function GoalCalendar({ year, today, entries }: { year: number; today: string; entries: Entry[] }) {
  const first = new Date(Date.UTC(year, 0, 1));
  const start = first.getUTCDay();
  const days = (Date.UTC(year + 1, 0, 1) - first.valueOf()) / 86400000;
  const byDate = new Map(entries.map((entry) => [entry.date, entry]));
  const cells = Array.from({ length: start + days }, (_, i) => {
    if (i < start) return <span class="ac-cell blank" />;
    const date = new Date(first.valueOf() + (i - start) * 86400000).toISOString().slice(0, 10);
    const entry = byDate.get(date);
    const recorded = Number(entry?.prayer_completed != null) + Number(entry?.steps != null);
    const met = Number(entry?.prayer_completed === true) + Number(entry?.steps != null && entry.steps >= 10000);
    const state = date > today ? 'future' : recorded === 0 ? 'none' : `met-${met}`;
    const label = `${formatDay(date, { dateStyle: 'long' })}: ${date > today ? 'future' : recorded === 0 ? 'no goals recorded' : `${met} of ${recorded} recorded goals met`}`;
    return <span class={`ac-cell ${state}`} role="img" aria-label={label} title={label} tabIndex={0} />;
  });
  return <div class="ac-calendar">
    <div class="ac-calendar-scroll"><div class="ac-calendar-inner">
      <div class="ac-months">{Array.from({ length: 12 }, (_, i) => <span>{formatDay(`${year}-${String(i + 1).padStart(2, '0')}-01`, { month: 'short' })}</span>)}</div>
      <div class="ac-calendar-body"><div class="ac-weekdays" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span></div><div class="ac-grid" style={{ gridTemplateColumns: `repeat(${Math.ceil((start + days) / 7)}, minmax(.65rem, 1fr))` }}>{cells}</div></div>
    </div></div>
    <div class="ac-legend">{[['future', 'Future'], ['none', 'No update'], ['met-0', '0 met'], ['met-1', '1 met'], ['met-2', '2 met']].map(([state, label]) => <span><i class={`ac-cell ${state}`} aria-hidden="true" /> {label}</span>)}</div>
    <p class="ac-note">Prayer and steps only. An unreported goal is not counted as missed.</p>
  </div>;
}

function WeightChart({ year, entries }: { year: number; entries: Entry[] }) {
  const points = entries.filter((e) => e.weight_lbs != null).slice().reverse();
  if (!points.length) return <div class="ac-chart"><p>No weigh-ins recorded for {year}.</p></div>;
  const min = Math.floor(Math.min(180, ...points.map((e) => Number(e.weight_lbs))) / 5) * 5 - 5;
  const max = Math.ceil(Math.max(180, ...points.map((e) => Number(e.weight_lbs))) / 5) * 5 + 5;
  const x = (date: string) => 50 + (new Date(`${date}T00:00:00Z`).valueOf() - Date.UTC(year, 0, 1)) / (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) * 820;
  const y = (weight: number) => 20 + (max - weight) / (max - min) * 140;
  return <div class="ac-chart"><div class="ac-calendar-scroll"><svg viewBox="0 0 900 215" role="img" aria-label={`Weight in ${year}. ${points.map((e) => `${formatDay(e.date, { month: 'short', day: 'numeric' })}: ${e.weight_lbs} pounds`).join('; ')}. Goal 180 pounds.`}>
    {[0, 1, 2, 3, 4].map((n) => { const value = min + (max - min) * n / 4; return <g><line x1="50" x2="870" y1={y(value)} y2={y(value)} class="ac-axis-line" /><text x="4" y={y(value) + 4}>{Number(value.toFixed(1))}</text></g>; })}
    <line x1="50" x2="870" y1={y(180)} y2={y(180)} class="ac-target" />
    <polyline points={points.map((e) => `${x(e.date)},${y(Number(e.weight_lbs))}`).join(' ')} class="ac-series" />
    {points.map((e) => <circle cx={x(e.date)} cy={y(Number(e.weight_lbs))} r="4" class="ac-point"><title>{`${e.date}: ${e.weight_lbs} lbs`}</title></circle>)}
    {Array.from({ length: 12 }, (_, i) => <text x={50 + i * 820 / 12} y="188">{formatDay(`${year}-${String(i + 1).padStart(2, '0')}-01`, { month: 'short' })}</text>)}
    <text x="870" y="209" text-anchor="end">Dashed line: 180 lb goal</text>
  </svg></div></div>;
}

function EntryRow({ entry }: { entry: Entry }) {
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState('');
  async function toggle() {
    if (!expanded) {
      try { setMessages(await api<Message[]>('messages', { params: { date: entry.date } })); setError(''); }
      catch (err) { setError(err instanceof Error ? err.message : 'Could not load messages.'); return; }
    }
    setExpanded(!expanded);
  }
  return <li class="ac-entry">
    <div class="ac-entry-date"><time dateTime={entry.date}>{formatDay(entry.date, { month: 'short', day: 'numeric' })}</time>
      <span class="ac-count"><Icon name="cheer" /> {entry.cheers} <span class="ac-sr">cheers</span></span>
      {entry.messages > 0 ? <button class="ac-message-count" type="button" onClick={toggle} aria-expanded={expanded} aria-controls={`messages-${entry.date}`}>{entry.messages} messages</button> : <span class="ac-count">0 messages</span>}
    </div>
    <div class="ac-entry-metrics">
      {entry.prayer_completed != null && <span><Icon name="prayer" /><span class="ac-sr">Prayer: </span>{entry.prayer_completed ? 'Yes' : 'No'}</span>}
      {entry.steps != null && <span><Icon name="steps" /><span class="ac-sr">Steps: </span>{entry.steps.toLocaleString()}</span>}
      {entry.weight_lbs != null && <span><Icon name="weight" /><span class="ac-sr">Weight: </span>{Number(entry.weight_lbs).toLocaleString()} lbs</span>}
    </div>
    {error && <p role="alert">{error}</p>}
    <div class="ac-thread" id={`messages-${entry.date}`} hidden={!expanded}>
      <h4>Messages for this day</h4>
      {messages.map((message) => <div class="ac-thread-message"><strong>{message.display_name}</strong><p>{message.body}</p></div>)}
    </div>
  </li>;
}

export default function Accountability() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [today, setToday] = useState('');
  const [year, setYear] = useState(0);
  const [chart, setChart] = useState<'goals' | 'weight'>('goals');
  const [cheer, setCheer] = useState<Cheer | null>(null);
  const [messageDate, setMessageDate] = useState('');
  const [status, setStatus] = useState('Loading accountability activity...');
  const [cheerStatus, setCheerStatus] = useState('');
  const [messageStatus, setMessageStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(10);
  const dialog = useRef<HTMLDialogElement>(null);

  async function refresh() { setEntries(await loadEntries()); }
  useEffect(() => {
    let active = true;
    const localDate = chicagoToday();
    setToday(localDate);
    setYear(Number(localDate.slice(0, 4)));
    loadEntries().then((data) => {
        if (!active) return;
        setEntries(data); setStatus('');
      }).catch((err) => { if (active) setStatus(err instanceof Error ? err.message : 'Could not load activity.'); });
    api<Cheer[]>('state', { body: { token: browserToken() } }).then((states) => {
      if (!active) return;
      const state = states[0];
      setCheer(state); setToday(state.date);
      setYear((selected) => selected === Number(localDate.slice(0, 4)) ? Number(state.date.slice(0, 4)) : selected);
    }).catch((err) => { if (active) setCheerStatus(err instanceof Error ? err.message : 'Cheering is unavailable.'); });
    return () => { active = false; };
  }, []);

  async function toggleCheer() {
    if (busy) return;
    setBusy(true); setCheerStatus('');
    try {
      const state = (await api<Cheer[]>('cheer', { body: { token: browserToken() } }))[0];
      setCheer(state); setToday(state.date);
      if (state.liked) { setMessageDate(state.date); setMessageStatus(''); dialog.current?.showModal(); }
      await refresh();
    } catch (err) { setCheerStatus(err instanceof Error ? err.message : 'Could not save your cheer.'); }
    finally { setBusy(false); }
  }

  async function sendMessage(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    setBusy(true); setMessageStatus('');
    try {
      await api('message', { body: { token: browserToken(), date: messageDate, name: values.get('name'), body: values.get('message') } });
      form.reset();
      dialog.current?.close();
      setCheerStatus('Your message was sent for review.');
    } catch (err) { setMessageStatus(err instanceof Error ? err.message : 'Could not send your message.'); }
    finally { setBusy(false); }
  }

  const latest = (key: 'prayer_completed' | 'steps' | 'weight_lbs') => entries.find((entry) => entry[key] != null);
  const prayer = latest('prayer_completed'), steps = latest('steps'), weight = latest('weight_lbs');
  const stepsTime = steps?.updated_at ? chicagoTime(steps.updated_at) : '';
  const years = [...new Set([year, ...entries.map((entry) => Number(entry.date.slice(0, 4)))])].filter(Boolean).sort((a, b) => b - a);
  const selected = entries.filter((entry) => entry.date.startsWith(String(year)));
  const visible = selected.slice(0, limit);
  const groups = [...new Set(visible.map((entry) => entry.date.slice(0, 7)))];
  return <>
    <div class="ac-breadcrumb">baldbeardedbuilder / accountability <span>Public</span></div>
    <div class="ac-intro"><div><h1>Keeping myself accountable.</h1><p>I set a few goals for the year. Here's where I'm checking in, one day at a time.</p></div>
      <button class="ac-button" type="button" disabled={!cheer || busy} aria-pressed={cheer?.liked} onClick={toggleCheer}><Icon name="cheer" /> Cheer me on</button></div>
    {status && <p role="status" class="ac-status">{status}</p>}
    {cheerStatus && <p role="status" class="ac-status">{cheerStatus}</p>}
    <section class="ac-goals" aria-label="Latest goal updates">
      <article><h2><Icon name="prayer" /> Prayer &amp; Bible study</h2><strong>{prayer ? (prayer.prayer_completed ? 'Yes' : 'No') : 'No update'}</strong><p>{prayer && `on ${formatDay(prayer.date, { month: 'short', day: 'numeric', year: 'numeric' })}`}</p><p>Goal: at least one hour each day</p></article>
      <article><h2><Icon name="steps" /> Daily steps</h2><strong>{steps?.steps?.toLocaleString() ?? 'No update'}</strong><p>{steps && `on ${formatDay(steps.date, { month: 'short', day: 'numeric', year: 'numeric' })}${stepsTime ? ` at ${stepsTime}` : ''}`}</p><p>Goal: 10,000 or more each day</p></article>
      <article><h2><Icon name="weight" /> Latest weigh-in</h2><strong>{weight ? `${weight.weight_lbs} lbs` : 'No update'}</strong><p>{weight && `on ${formatDay(weight.date, { month: 'short', day: 'numeric', year: 'numeric' })}`}</p><p>Goal: 180 lbs</p></article>
    </section>
    {year > 0 && <section class="ac-activity" aria-label="Accountability activity">
      <nav class="ac-years" aria-label="Activity years">{years.map((item) => <button type="button" aria-pressed={year === item} onClick={() => { setYear(item); setLimit(10); }}>{item}</button>)}</nav>
      <div class="ac-main">
        <div class="ac-chart-heading"><h2>{chart === 'goals' ? `Daily goals ${year === Number(today.slice(0, 4)) ? 'this year' : `in ${year}`}` : `Weight ${year === Number(today.slice(0, 4)) ? 'this year' : `in ${year}`}`}</h2>
          <div class="ac-switch" role="group" aria-label="Choose chart"><button type="button" aria-pressed={chart === 'goals'} onClick={() => setChart('goals')}>Daily goals</button><button type="button" aria-pressed={chart === 'weight'} onClick={() => setChart('weight')}>Weight</button></div></div>
        {chart === 'goals' ? <GoalCalendar year={year} today={today || chicagoToday()} entries={selected} /> : <WeightChart year={year} entries={selected} />}
        <h2 class="ac-timeline-title">Accountability activity</h2>
        {!selected.length && <p>No activity recorded for {year}.</p>}
        {groups.map((month) => <section class="ac-month"><h3>{formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}</h3><div class="ac-events"><h4>Check-ins and weigh-ins</h4><ul>{visible.filter((entry) => entry.date.startsWith(month)).map((entry) => <EntryRow key={entry.date} entry={entry} />)}</ul></div></section>)}
        {limit < selected.length && <button class="ac-more" type="button" onClick={() => setLimit(limit + 10)}>Show more activity</button>}
      </div>
    </section>}
    <dialog ref={dialog} class="ac-dialog" aria-labelledby="ac-dialog-title">
      <h2 id="ac-dialog-title">Thanks for cheering me on!</h2>
      <p>Your cheer was added for {messageDate && formatDay(messageDate, { dateStyle: 'long' })}.</p>
      <p>Want to leave a message too?</p>
      <form onSubmit={sendMessage}><label for="ac-name">Your name</label><input id="ac-name" name="name" maxLength={60} required /><label for="ac-message">Your message</label><textarea id="ac-message" name="message" maxLength={500} required /><p>Messages are reviewed before they appear.</p><div class="ac-dialog-actions"><button type="button" onClick={() => dialog.current?.close()}>Not now</button><button type="submit" disabled={busy}>Send message</button></div><p role="status">{messageStatus}</p></form>
    </dialog>
  </>;
}
