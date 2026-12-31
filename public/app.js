import { useState, useEffect, useRef, Context, useApp, Link, Logo, Icon, Modal, Input, Notice, Empty, useAction, request, form } from './ui.js';
import { Catalog, Detail, Learning } from './catalog.js';
import { Admin } from './admin.js';
function Auth({ mode }) {
    const { auth, demo, refresh, go } = useApp();
    const { error, run, busy } = useAction(), [reveal, setReveal] = useState(false);
    const reg = mode === 'register';
    const submit = data => run(async () => {
        const person = await request('/auth/' + mode, data);
        auth(null);
        await refresh();
        if (person.role === 'admin')
            go('/admin');
    });
    return React.createElement(Modal, { title: reg ? 'Create your account' : 'Sign in to Orbit', close: () => auth(null) },
        React.createElement("form", { className: "stack", onSubmit: e => { e.preventDefault(); submit(form(e)); } },
            reg && React.createElement(Input, { label: "Full name", name: "name", maxLength: 100, autoComplete: "name" }),
            React.createElement(Input, { label: "Email address", name: "email", type: "email", autoComplete: "email", maxLength: 190 }),
            React.createElement("label", { className: "field" },
                "Password",
                React.createElement("div", { className: "relative" },
                    React.createElement("input", { required: true, type: reveal ? 'text' : 'password', placeholder: reg ? 'At least 10 characters' : '', minLength: 10, maxLength: 128, name: "password", autoComplete: reg ? 'new-password' : 'current-password' }),
                    React.createElement("button", { type: "button", "aria-label": reveal ? 'Hide password' : 'Show password', className: "reveal iconbtn", onClick: () => setReveal(!reveal) },
                        React.createElement(Icon, { name: reveal ? 'EyeOff' : 'Eye' })))),
            React.createElement(Notice, { error: error }),
            React.createElement("button", { className: "btn", disabled: busy }, busy ? 'Please wait…' : reg ? 'Create account' : 'Sign in')),
        React.createElement("p", { className: "text-center" },
            reg ? 'Already registered?' : 'New to Orbit?',
            " ",
            React.createElement("button", { className: "link", onClick: () => auth(reg ? 'login' : 'register') }, reg ? 'Sign in' : 'Create account')),
        !reg && demo && React.createElement("div", { className: "demobox" },
            React.createElement("strong", null, "Try a demo account"),
            React.createElement("div", { className: "flex gap-2" }, ['student', 'admin'].map(role => React.createElement("button", { className: "btn outline flex-1", disabled: busy, key: role, onClick: () => submit({ email: demo[role], password: demo.password }) }, role === 'admin' ? 'Admin demo' : 'Student demo')))));
}
function Header() {
    const { user, page, go, auth, refresh } = useApp();
    const [menu, setMenu] = useState(false);
    const admin = user?.role === 'admin';
    const logout = async () => { await request('/auth/logout', {}); await refresh(); go('/'); };
    const nav = [['/', 'Courses'], ['/saved', 'Saved'], admin ? ['/admin', 'Dashboard'] : ['/learning', 'My learning'], ['/about', 'About']];
    return React.createElement("header", null,
        React.createElement("div", { className: "wrap nav flex items-center justify-between" },
            React.createElement(Logo, null),
            React.createElement("div", { className: 'navgroup ' + (menu ? 'expanded' : ''), onClick: () => setMenu(false) },
                React.createElement("nav", null, nav.map(([to, l]) => React.createElement(Link, { key: to, to: to, "aria-current": (to === '/' ? (page === '/' || page.startsWith('/courses/')) : page.startsWith(to)) ? 'page' : undefined }, l))),
                React.createElement("div", { className: "account flex items-center gap-3" }, user ? React.createElement(React.Fragment, null,
                    React.createElement(Link, { to: admin ? '/admin' : '/learning', className: "identity" },
                        React.createElement("span", null, user.name[0].toUpperCase()),
                        user.name.split(' ')[0]),
                    React.createElement("button", { onClick: logout, className: "iconbtn", "aria-label": "Sign out", title: "Sign out" },
                        React.createElement(Icon, { name: "LogOut" }))) : React.createElement(React.Fragment, null,
                    React.createElement("button", { className: "signin", onClick: () => auth('login') }, "Sign in"),
                    React.createElement("button", { className: "btn", onClick: () => auth('register') }, "Create account")))),
            React.createElement("button", { className: "iconbtn mobile", "aria-label": "Menu", "aria-expanded": menu, onClick: () => setMenu(!menu) },
                React.createElement(Icon, { name: menu ? 'X' : 'Menu', size: 25 }))));
}
function About() {
    return React.createElement("section", { className: "wrap page" },
        React.createElement("div", { className: "details" },
            React.createElement("div", null,
                React.createElement("h1", null, "Orbit Academy"),
                React.createElement("p", null, "Learn technology in small, instructor-led groups in Cairo. Each group has a fixed schedule and a set of hands-on classes. Choose your group, reserve one seat and see your timetable in My learning."),
                React.createElement("h2", null, "Before you enroll"),
                React.createElement("p", null, "Fees cover every class in a group. Pay at the center. You can withdraw through My learning until 24 hours before the first class. Contact the office if you need help closer to the start."),
                React.createElement(Link, { to: "/", className: "btn" }, "Browse courses")),
            React.createElement("div", { className: "panel" },
                React.createElement("h2", null, "Visit the center"),
                React.createElement("p", { className: "line" },
                    React.createElement(Icon, { name: "MapPin" }),
                    "12 Orbit Square, Cairo, Egypt"),
                React.createElement("p", { className: "line" },
                    React.createElement(Icon, { name: "Clock3" }),
                    "Saturday \u2013 Thursday, 09:00 \u2013 21:00"),
                React.createElement("p", { className: "line" },
                    React.createElement(Icon, { name: "Mail" }),
                    "office@orbit.example"),
                React.createElement("small", null, "Orbit Academy is a fictional center for this portfolio project. These contact details are examples."))));
}
function initialBookmarks() { try {
    return JSON.parse(localStorage.getItem('orbit-saved') || '[]').filter(Number.isInteger);
}
catch {
    return [];
} }
function App() {
    const [url, setURL] = useState(location.pathname + location.search);
    const [mode, auth] = useState(null), [problem, setProblem] = useState('');
    const [data, setData] = useState(null), [saved, setSaved] = useState(initialBookmarks);
    const [filters, setFilters] = useState({ query: '', level: '', availability: '', layout: 'grid' });
    const seq = useRef(0);
    const parsed = new URL(url, location.origin), page = parsed.pathname, query = parsed.searchParams;
    function go(to, scroll = true) {
        if (to !== location.pathname + location.search)
            history.pushState(null, '', to);
        setURL(to);
        auth(null);
        if (scroll)
            window.scrollTo(0, 0);
    }
    async function refresh() {
        const n = ++seq.current;
        try {
            const session = await request('/session');
            const [catalog, my, admin] = await Promise.all([request('/courses'), session.user?.role === 'student' ? request('/me/enrollments') : [], session.user?.role === 'admin' ? request('/admin/overview') : null]);
            if (n === seq.current) {
                setData({ ...session, ...catalog, my, admin });
                setProblem('');
            }
        }
        catch (e) {
            if (n === seq.current) {
                setProblem(e.message);
                setData(null);
            }
        }
    }
    useEffect(() => {
        refresh();
        const back = () => { setURL(location.pathname + location.search); auth(null); };
        const refocus = () => { if (document.visibilityState === 'visible')
            refresh(); };
        const timer = setInterval(refocus, 60000);
        addEventListener('popstate', back);
        document.addEventListener('visibilitychange', refocus);
        return () => { removeEventListener('popstate', back); document.removeEventListener('visibilitychange', refocus); clearInterval(timer); };
    }, []);
    useEffect(() => { document.title = (page.startsWith('/admin') ? 'Dashboard' : page === '/learning' ? 'My learning' : page === '/saved' ? 'Saved courses' : page === '/about' ? 'About' : 'Courses') + ' | Orbit Academy'; }, [page]);
    function toggle(id) {
        const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id];
        setSaved(next);
        try {
            localStorage.setItem('orbit-saved', JSON.stringify(next));
        }
        catch { }
    }
    if (!data)
        return problem ? React.createElement(Empty, { title: "Could not load the academy", detail: problem },
            React.createElement("button", { className: "btn", onClick: refresh }, "Try again")) : React.createElement("div", { className: "loading", role: "status" }, "Loading Orbit Academy\u2026");
    const detail = page.match(/^\/courses\/(\d+)$/);
    const content = page === '/' || page === '/saved' ? React.createElement(Catalog, { savedOnly: page === '/saved' }) : detail ? React.createElement(Detail, { key: page, id: Number(detail[1]) }) : page === '/learning' ? React.createElement(Learning, null) : page === '/about' ? React.createElement(About, null) : page === '/admin' || page.startsWith('/admin/') ? React.createElement(Admin, { key: page }) : React.createElement(Empty, { title: "Page not found" },
        React.createElement(Link, { className: "btn", to: "/" }, "Browse courses"));
    return React.createElement(Context.Provider, { value: { ...data, auth, refresh, go, page, query, saved, toggle, filters, setFilters } },
        React.createElement(Header, { key: page }),
        React.createElement("main", null, content),
        React.createElement("footer", null,
            React.createElement("div", { className: "wrap flex justify-between items-center gap-4 flex-wrap" },
                React.createElement(Logo, null),
                React.createElement("span", null, "In-person learning \u00B7 Cairo, Egypt"),
                React.createElement(Link, { to: "/about" }, "Contact & policies"))),
        mode && React.createElement(Auth, { key: mode, mode: mode }));
}
const root = document.getElementById('root');
if (ReactDOM.createRoot)
    ReactDOM.createRoot(root).render(React.createElement(App, null));
else
    ReactDOM.render(React.createElement(App, null), root);
