import { icons } from './icons.js';
export const { useState, useEffect, useRef, useContext } = React;
export const Context = React.createContext({});
export const useApp = () => useContext(Context);
export const levels = ['Beginner', 'Intermediate', 'Advanced'];
export const DAY = 86400000;
export const money = n => 'EGP ' + (n / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const fmt = (time, options) => new Date(time).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', ...options });
export const date = time => fmt(time, { weekday: 'short', month: 'short', day: 'numeric' });
export const clock = time => fmt(time, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const slot = m => clock(m.start_utc) + ' – ' + clock(m.end_utc);
export const wall = t => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t).replace(' ', 'T');
export const first = g => g.meetings[0].start_utc;
export const last = g => g.meetings[g.meetings.length - 1].end_utc;
export const groupState = (g, now) => g.state === 'cancelled' ? 'Cancelled' : g.state === 'draft' ? 'Draft' : last(g) <= now ? 'Ended' : first(g) <= now ? 'Started' : g.remaining ? 'Open' : 'Full';
export const available = (g, now) => groupState(g, now) === 'Open';
export const form = e => Object.fromEntries(new FormData(e.currentTarget));
export async function request(path, body, method = body ? 'POST' : 'GET') {
    const r = await fetch('/api' + path, { method, headers: { 'X-Orbit': 'web', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const result = await r.json();
    if (!r.ok)
        throw Object.assign(new Error(result.error || 'Request failed.'), { status: r.status });
    return result;
}
export function Icon({ name, size = 19, filled = false }) {
    return React.createElement("svg", { "aria-hidden": "true", width: size, height: size, fill: filled ? 'currentColor' : 'none', stroke: "currentColor", strokeWidth: "1.85", strokeLinecap: "round", strokeLinejoin: "round", viewBox: "0 0 24 24" }, icons[name].map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs })));
}
export function Link({ to, children, ...props }) {
    const { go } = useApp();
    return React.createElement("a", { href: to, onClick: e => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
            e.preventDefault();
            go(to);
        } }, ...props }, children);
}
export function Select({ label, children, ...props }) {
    return React.createElement("span", { className: "selector" },
        React.createElement("select", { "aria-label": label, ...props }, children),
        React.createElement(Icon, { name: "ChevronDown", size: 16 }));
}
export function Search({ label = 'Search', ...props }) {
    return React.createElement("label", { className: "search flex items-center gap-3" },
        React.createElement(Icon, { name: "Search", size: 21 }),
        React.createElement("input", { type: "search", placeholder: label, "aria-label": label, ...props }));
}
export function Modal({ title, close, children, wide }) {
    const ref = useRef();
    useEffect(() => { const el = ref.current; el.showModal(); return () => el.close(); }, []);
    return React.createElement("dialog", { ref: ref, "aria-labelledby": "dialog-title", className: wide ? 'wide' : '', onCancel: e => { e.preventDefault(); close(); }, onClick: e => { if (e.target === e.currentTarget)
            close(); } },
        React.createElement("div", { className: "dialog-inner" },
            React.createElement("div", { className: "flex justify-between items-center gap-3" },
                React.createElement("h2", { id: "dialog-title" }, title),
                React.createElement("button", { "aria-label": "Close", className: "iconbtn", onClick: close },
                    React.createElement(Icon, { name: "X" }))),
            children));
}
export function Notice({ error }) { return error ? React.createElement("p", { role: "alert", className: "notice" }, error) : null; }
export function Empty({ title, detail, children }) {
    return React.createElement("div", { className: "empty" },
        React.createElement(Icon, { name: "FolderOpen", size: 32 }),
        React.createElement("h3", null, title),
        detail && React.createElement("p", null, detail),
        children);
}
export function Tag({ children }) { return React.createElement("span", { className: 'tag ' + String(children).toLowerCase() }, children); }
export function Input({ label, ...props }) {
    return React.createElement("label", { className: "field" },
        label,
        React.createElement("input", { required: true, ...props }));
}
export function useAction() {
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    async function run(fn) {
        if (busy)
            return;
        setBusy(true);
        setError('');
        try {
            await fn();
        }
        catch (e) {
            setError(e.message || 'Something went wrong. Please retry.');
        }
        finally {
            setBusy(false);
        }
    }
    return { busy, error, run };
}
export function Logo() {
    return React.createElement(Link, { to: "/", className: "brand flex items-center" },
        React.createElement("img", { width: "39", height: "39", src: "/orbit.svg", alt: "" }),
        "Orbit",
        React.createElement("span", null, "Academy"));
}
export function Schedule({ group }) {
    return React.createElement("ul", { className: "schedule" }, group.meetings.map(m => React.createElement("li", { key: m.start_utc },
        React.createElement("span", null, date(m.start_utc)),
        React.createElement("strong", null, slot(m)))));
}
