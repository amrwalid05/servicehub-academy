import { Icon, Link, Search, Select, Modal, Tag, Schedule, Empty, Notice, levels, useApp, useState, useAction, money, groupState, available, date, clock, first, last, slot, DAY, request } from './ui.js';
function CourseCard({ course, groups, saved, toggle }) {
    const { now } = useApp();
    const opts = groups.filter(g => available(g, now));
    const pick = opts[0] || groups[0];
    const classes = pick?.meetings.length;
    const fees = (opts.length ? opts : groups).map(g => g.fee_minor);
    return React.createElement("article", { className: "course" },
        React.createElement("div", { className: 'cover ' + course.art },
            React.createElement("img", { alt: "", src: '/art/' + course.art + '.svg' }),
            React.createElement("button", { "aria-label": (saved ? 'Remove bookmark for ' : 'Bookmark ') + course.title, "aria-pressed": saved, title: saved ? 'Remove bookmark' : 'Save course', className: "save", onClick: () => toggle(course.id) },
                React.createElement(Icon, { name: "Bookmark", size: 19, filled: saved }))),
        React.createElement("div", { className: "course-content" },
            React.createElement("div", { className: "flex items-center gap-3 meta" },
                React.createElement(Tag, null, course.level),
                classes > 0 && React.createElement("span", { className: "flex items-center gap-2" },
                    React.createElement(Icon, { name: "CalendarDays", size: 16 }),
                    classes,
                    " ",
                    classes === 1 ? 'class' : 'classes')),
            React.createElement("h3", null,
                React.createElement(Link, { className: "card-link", to: '/courses/' + course.id }, course.title)),
            React.createElement("p", null, course.description),
            React.createElement("div", { className: "price flex items-center justify-between gap-2" },
                React.createElement("strong", null, pick ? ((new Set(fees).size > 1 ? 'From ' : '') + money(Math.min(...fees))) : 'Coming soon'),
                React.createElement("span", null, opts.length ? 'View groups (' + opts.length + ' open)' : groups.length ? 'No open seats' : 'View course'))));
}
export function Catalog({ savedOnly = false }) {
    const { courses, groups, now, saved, toggle, filters, setFilters } = useApp();
    const { query, level, availability, layout } = filters;
    const change = patch => setFilters({ ...filters, ...patch });
    const visible = courses.filter(c => {
        if (savedOnly && !saved.includes(c.id))
            return false;
        const matches = groups.filter(g => g.course_id === c.id);
        const free = matches.some(g => available(g, now));
        const fields = [c.title, c.level, c.description, c.syllabus, ...matches.map(g => g.teacher)].join(' ').toLowerCase();
        return fields.includes(query.trim().toLowerCase()) && (!level || level === c.level) && (!availability || (availability === 'open' ? free : !free));
    });
    const filtersOn = query || level || availability;
    return React.createElement(React.Fragment, null,
        !savedOnly && React.createElement("section", { className: "hero" },
            React.createElement("div", { className: "wrap hero-inner" },
                React.createElement("div", { className: "intro" },
                    React.createElement("div", { className: "eyebrow flex items-center gap-2" },
                        React.createElement("span", null),
                        "IN-PERSON COURSES IN CAIRO"),
                    React.createElement("h1", null,
                        "Explore ",
                        React.createElement("em", null, "courses")),
                    React.createElement("p", null, "Learn in small groups. Find a class that fits your schedule."),
                    React.createElement(Search, { label: "Search courses, topics or instructors", value: query, onChange: e => change({ query: e.target.value }) })),
                React.createElement("img", { className: "hero-art", src: "/art/hero.svg", alt: "" }))),
        React.createElement("section", { className: "wrap catalog" },
            savedOnly && React.createElement(React.Fragment, null,
                React.createElement("h1", null, "Saved courses"),
                React.createElement("p", null, "Your bookmarks on this device."),
                React.createElement(Search, { label: "Search saved courses", value: query, onChange: e => change({ query: e.target.value }) })),
            React.createElement("div", { className: "toolbar flex items-center justify-between gap-3 flex-wrap" },
                React.createElement("h2", { className: "flex items-center gap-3" },
                    filtersOn ? 'Search results' : savedOnly ? 'Bookmarks' : 'All courses',
                    " ",
                    React.createElement("span", { className: "count", "aria-live": "polite" }, visible.length)),
                React.createElement("div", { className: "filters flex items-center gap-3" },
                    React.createElement(Select, { label: "Level", value: level, onChange: e => change({ level: e.target.value }) },
                        React.createElement("option", { value: "" }, "All levels"),
                        levels.map(l => React.createElement("option", { key: l }, l))),
                    React.createElement(Select, { label: "Availability", value: availability, onChange: e => change({ availability: e.target.value }) },
                        React.createElement("option", { value: "" }, "Availability"),
                        React.createElement("option", { value: "open" }, "Open seats"),
                        React.createElement("option", { value: "closed" }, "Unavailable")),
                    React.createElement("div", { className: "switch flex" }, ['grid', 'list'].map(l => React.createElement("button", { key: l, className: "iconbtn", "aria-label": l + ' view', "aria-pressed": layout === l, onClick: () => change({ layout: l }) },
                        React.createElement(Icon, { name: l === 'grid' ? 'LayoutGrid' : 'List', size: 18 })))))),
            visible.length ? React.createElement("div", { className: 'cards ' + layout }, visible.map(c => React.createElement(CourseCard, { key: c.id, course: c, saved: saved.includes(c.id), toggle: toggle, groups: groups.filter(g => g.course_id === c.id) }))) :
                React.createElement(Empty, { title: filtersOn ? 'No matching courses' : savedOnly ? 'No saved courses yet' : 'No courses yet', detail: filtersOn ? 'Try a different keyword or change your filters.' : savedOnly ? 'Select the bookmark on a course to save it here.' : 'Check back when the academy publishes a course.' }, filtersOn ? React.createElement("button", { className: "btn", onClick: () => change({ query: '', level: '', availability: '' }) }, "Clear filters") : savedOnly && React.createElement(Link, { className: "btn", to: "/" }, "Explore courses"))));
}
function ConfirmSeat({ group, close }) {
    const { run, busy, error } = useAction();
    const { refresh, go } = useApp();
    const [done, setDone] = useState(null);
    async function confirm() {
        try {
            const result = await request('/enrollments', { group_id: group.id });
            setDone(result.id);
        }
        finally {
            await refresh();
        }
    }
    return React.createElement(Modal, { title: done ? 'You’re enrolled!' : 'Confirm enrollment', close: close }, done ? React.createElement(React.Fragment, null,
        React.createElement("p", null,
            "Your seat in ",
            React.createElement("b", null, group.code),
            " is confirmed. Reference #",
            done,
            ". Please pay ",
            money(group.fee_minor),
            " at the center."),
        React.createElement("button", { className: "btn w-full", onClick: () => go('/learning') }, "View my schedule")) :
        React.createElement(React.Fragment, null,
            React.createElement("p", null,
                group.title,
                " \u00B7 ",
                group.code,
                " \u00B7 ",
                group.room),
            React.createElement(Schedule, { group: group }),
            React.createElement("p", null,
                "All times are in Cairo. Pay ",
                React.createElement("strong", null, money(group.fee_minor)),
                " at the center for the full course. Withdraw until ",
                date(first(group) - DAY),
                " at ",
                clock(first(group) - DAY),
                "."),
            React.createElement(Notice, { error: error }),
            React.createElement("button", { disabled: busy, className: "btn w-full", onClick: () => run(confirm) }, busy ? 'Reserving…' : 'Confirm my seat')));
}
export function Detail({ id }) {
    const { courses, groups, query, user, now, my, go, auth, saved, toggle } = useApp();
    const [confirm, setConfirm] = useState(null), [openOnly, setOpenOnly] = useState(false);
    const c = courses.find(c => c.id === id);
    if (!c)
        return React.createElement(Empty, { title: "Course not found" },
            React.createElement(Link, { className: "btn", to: "/" }, "Browse courses"));
    const list = groups.filter(g => g.course_id === id);
    const selected = Number(query.get('group'));
    const current = list.find(g => g.id === selected);
    const filtered = list.filter(g => !openOnly || available(g, now));
    const path = '/courses/' + id;
    return React.createElement("section", { className: "wrap page" },
        React.createElement(Link, { to: "/", className: "back" },
            React.createElement(Icon, { name: "ChevronLeft", size: 16 }),
            " All courses"),
        React.createElement("div", { className: "details" },
            React.createElement("article", null,
                React.createElement("div", { className: 'cover ' + c.art },
                    React.createElement("img", { src: '/art/' + c.art + '.svg', alt: "" })),
                React.createElement("div", { className: "flex items-center justify-between gap-2" },
                    React.createElement(Tag, null, c.level),
                    React.createElement("button", { className: "link flex items-center gap-2", onClick: () => toggle(id) },
                        React.createElement(Icon, { name: "Bookmark", size: 17, filled: saved.includes(id) }),
                        saved.includes(id) ? 'Saved' : 'Save course')),
                React.createElement("h1", null, c.title),
                React.createElement("p", null, c.description),
                React.createElement("h3", null, "What you\u2019ll learn"),
                React.createElement("ul", { className: "topics" }, c.syllabus.split('|').map((s, i) => React.createElement("li", { key: i },
                    React.createElement(Icon, { name: "Check", size: 17 }),
                    s)))),
            React.createElement("div", null,
                React.createElement("div", { className: "flex items-center flex-wrap gap-3 justify-between" },
                    React.createElement("h2", null, "Choose a group"),
                    React.createElement("label", { className: "check" },
                        React.createElement("input", { type: "checkbox", checked: openOnly, onChange: e => setOpenOnly(e.target.checked) }),
                        " Open only")),
                React.createElement("p", null, "All classes are in person. Times are shown in Cairo time."),
                selected > 0 && !current && React.createElement(Notice, { error: "That group is no longer available. Choose a different group." }),
                filtered.map(g => {
                    const status = groupState(g, now), isOpen = status === 'Open', expanded = current?.id === g.id;
                    const enrolled = my.some(e => e.group_id === g.id && e.status === 'confirmed');
                    return React.createElement("article", { className: 'panel option ' + (expanded ? 'selected' : ''), key: g.id },
                        React.createElement("div", { className: "flex items-center justify-between gap-2" },
                            React.createElement("h3", null,
                                "Group ",
                                g.code),
                            React.createElement(Tag, null, enrolled ? 'Enrolled' : status)),
                        React.createElement("p", { className: "line" },
                            React.createElement(Icon, { name: "UserRound" }),
                            g.teacher,
                            " \u00B7 ",
                            g.room),
                        React.createElement("p", { className: "line" },
                            React.createElement(Icon, { name: "CalendarDays" }),
                            date(first(g)),
                            " \u00B7 ",
                            slot(g.meetings[0])),
                        React.createElement("p", { className: "line" },
                            React.createElement(Icon, { name: "Users" }),
                            g.remaining,
                            " of ",
                            g.seat_limit,
                            " seats left \u00B7 ",
                            money(g.fee_minor)),
                        expanded && React.createElement(Schedule, { group: g }),
                        React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-2" },
                            React.createElement("button", { className: "link", "aria-expanded": expanded, onClick: () => go(expanded ? path : path + '?group=' + g.id, false) }, expanded ? 'Hide dates' : 'See all ' + g.meetings.length + ' dates'),
                            enrolled ? React.createElement(Link, { className: "btn small", to: "/learning" }, "My learning") : user?.role === 'admin' ? React.createElement(Link, { to: '/admin/groups?group=' + g.id, className: "btn small" }, "Manage") : React.createElement("button", { disabled: !isOpen, className: "btn small", onClick: () => { go(path + '?group=' + g.id, false); user ? setConfirm(g) : auth('login'); } }, isOpen ? (user ? 'Reserve seat' : 'Sign in to enroll') : status)));
                }),
                !filtered.length && React.createElement(Empty, { title: list.length ? 'No open groups' : 'No groups scheduled', detail: "Try another course or check back later." }))),
        confirm && React.createElement(ConfirmSeat, { group: confirm, close: () => setConfirm(null) }));
}
export function Learning() {
    const { my, user, auth, refresh, now } = useApp();
    const [target, setTarget] = useState(null);
    const { error, busy, run } = useAction();
    if (!user)
        return React.createElement(Empty, { title: "Your learning schedule", detail: "Sign in to view your classes and manage your enrollments." },
            React.createElement("button", { className: "btn", onClick: () => auth('login') }, "Sign in"));
    if (user.role === 'admin')
        return React.createElement(Empty, { title: "Admin workspace" },
            React.createElement(Link, { className: "btn", to: "/admin" }, "Open dashboard"));
    const active = my.filter(e => e.status === 'confirmed' && last(e.group) > now);
    const history = my.filter(e => !active.includes(e));
    const meetings = active.flatMap(e => e.group.meetings.filter(m => m.end_utc > now).map(m => ({ ...m, g: e.group }))).sort((a, b) => a.start_utc - b.start_utc);
    return React.createElement("section", { className: "wrap page" },
        React.createElement("h1", null, "My learning"),
        React.createElement("p", null,
            "Welcome, ",
            user.name,
            ". Your class times are shown in Cairo time."),
        React.createElement("div", { className: "details learning" },
            React.createElement("div", null,
                React.createElement("h2", null, "Upcoming classes"),
                meetings.length ? React.createElement("div", { className: "panel" }, meetings.map(m => React.createElement("div", { key: m.start_utc, className: "meeting" },
                    React.createElement("div", null,
                        React.createElement("strong", null, date(m.start_utc)),
                        React.createElement("small", null, slot(m))),
                    React.createElement("div", null,
                        React.createElement("b", null, m.g.title),
                        React.createElement("small", null,
                            m.g.code,
                            " \u00B7 ",
                            m.g.room,
                            " \u00B7 ",
                            m.g.teacher))))) : React.createElement(Empty, { title: "No upcoming classes" },
                    React.createElement(Link, { to: "/", className: "btn" }, "Find a course"))),
            React.createElement("div", null,
                React.createElement("h2", null, "My enrollments"),
                [...active, ...history].map(e => React.createElement("article", { className: "panel", key: e.id },
                    React.createElement("div", { className: "flex items-center justify-between gap-2" },
                        React.createElement("h3", null, e.group.title),
                        React.createElement(Tag, null, e.status === 'cancelled' ? 'Cancelled' : last(e.group) <= now ? 'Ended' : 'Enrolled')),
                    React.createElement("p", null,
                        e.group.code,
                        " \u00B7 ",
                        money(e.fee_minor),
                        " \u00B7 Reference #",
                        e.id),
                    active.includes(e) ? (first(e.group) - now >= DAY ? React.createElement(React.Fragment, null,
                        React.createElement("small", null,
                            "Withdraw by ",
                            date(first(e.group) - DAY),
                            ", ",
                            clock(first(e.group) - DAY)),
                        React.createElement("button", { className: "link danger", onClick: () => setTarget(e) }, "Withdraw")) : React.createElement("small", null, "Self-service withdrawal has closed.")) : e.status === 'cancelled' && available(e.group, now) && React.createElement(Link, { className: "link", to: '/courses/' + e.group.course_id + '?group=' + e.group.id }, "View group"))),
                !my.length && React.createElement("p", null, "Your confirmed groups will appear here."))),
        target && React.createElement(Modal, { title: 'Withdraw from ' + target.group.code + '?', close: () => setTarget(null) },
            React.createElement("p", null, "Your place will be released and these classes will leave your timetable."),
            React.createElement(Notice, { error: error }),
            React.createElement("button", { className: "btn negative", disabled: busy, onClick: () => run(async () => { await request('/enrollments/' + target.id + '/cancel', {}); await refresh(); setTarget(null); }) }, "Confirm withdrawal")));
}
