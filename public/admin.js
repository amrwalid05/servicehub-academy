import { useState, useApp, Icon, Link, Tag, Empty, Modal, Schedule, Notice, Select, Search, Input, levels, date, money, groupState, available, first, last, slot, wall, form, request, useAction } from './ui.js';
const pages = [['overview', 'ChartColumn', 'Overview'], ['courses', 'BookOpen', 'Courses'], ['groups', 'CalendarDays', 'Groups'], ['students', 'Users', 'Students'], ['resources', 'Building2', 'Rooms & teachers']];
function EditDialog({ item, close }) {
    const { admin, refresh } = useApp();
    const { run, busy, error } = useAction();
    const { kind, row = {}, title } = item;
    const [dates, setDates] = useState(() => row.meetings?.map(m => ({ start: wall(m.start_utc), end: wall(m.end_utc) })) || [{ start: '', end: '' }]);
    const [state, setState] = useState('draft');
    const save = async (data) => {
        let route = '/admin/' + kind, method = 'POST';
        if (row.id) {
            route += '/' + row.id;
            method = 'PATCH';
        }
        if (kind === 'groups') {
            data.meetings = dates;
            data.fee_minor = Math.round(Number(data.fee) * 100);
            data.state = state;
        }
        await request(route, data, method);
        await refresh();
        close();
    };
    function choice(label, key, list, format) {
        return React.createElement("label", { className: "field" },
            label,
            React.createElement(Select, { label: label, name: key, defaultValue: row[key] || '', required: true },
                React.createElement("option", { value: "", disabled: true },
                    "Select ",
                    label.toLowerCase()),
                list.map(i => React.createElement("option", { key: i.id, value: i.id }, format(i)))));
    }
    return React.createElement(Modal, { title: title, close: close, wide: kind === 'groups' },
        React.createElement("form", { className: "stack", onSubmit: e => { e.preventDefault(); const data = form(e); run(() => save(data)); } },
            kind === 'courses' && React.createElement(React.Fragment, null,
                React.createElement(Input, { label: "Course title", name: "title", maxLength: 90, defaultValue: row.title }),
                React.createElement("div", { className: "pair" },
                    React.createElement("label", { className: "field" },
                        "Level",
                        React.createElement(Select, { name: "level", label: "Level", defaultValue: row.level }, levels.map(s => React.createElement("option", { key: s }, s)))),
                    React.createElement("label", { className: "field" },
                        "Cover",
                        React.createElement(Select, { label: "Cover", name: "art", defaultValue: row.art || 'code' }, Object.entries({ js: 'JavaScript', sql: 'Database', python: 'Python', node: 'Node.js', react: 'React', design: 'Design', code: 'Programming' }).map(([a, l]) => React.createElement("option", { key: a, value: a }, l))))),
                React.createElement("label", { className: "field" },
                    "Description",
                    React.createElement("textarea", { name: "description", required: true, rows: "3", maxLength: 420, defaultValue: row.description })),
                React.createElement("label", { className: "field" },
                    "Syllabus, one topic per line",
                    React.createElement("textarea", { name: "syllabus", required: true, rows: "4", maxLength: 1800, defaultValue: row.syllabus?.split('|').join('\n') }))),
            kind === 'students' && React.createElement(React.Fragment, null,
                React.createElement(Input, { label: "Student name", name: "name", defaultValue: row.name }),
                React.createElement(Input, { label: "Phone", required: false, name: "phone", type: "tel", defaultValue: row.phone })),
            kind === 'rooms' && React.createElement(React.Fragment, null,
                React.createElement(Input, { label: "Room name", name: "name", maxLength: 60 }),
                React.createElement(Input, { label: "Capacity", type: "number", min: 1, max: 1000, name: "capacity" })),
            kind === 'instructors' && React.createElement(Input, { label: "Teacher name", maxLength: 80, name: "name" }),
            kind === 'enrollments' && React.createElement(React.Fragment, null,
                choice('Student', 'student_id', admin.students, s => s.name + ' · ' + s.email),
                choice('Group', 'group_id', admin.groups.filter(g => available(g, Date.now())), g => g.code + ' · ' + g.title + ' (' + g.remaining + ' left)')),
            kind === 'groups' && React.createElement(React.Fragment, null,
                React.createElement("div", { className: "pair" },
                    choice('Course', 'course_id', admin.courses.filter(c => !c.archived), c => c.title),
                    React.createElement(Input, { label: "Group code", name: "code", placeholder: "JS-C", defaultValue: row.code, maxLength: 24 })),
                React.createElement("div", { className: "pair" },
                    choice('Teacher', 'instructor_id', admin.teachers, t => t.name),
                    choice('Room', 'room_id', admin.rooms, r => r.name + ' · ' + r.capacity + ' seats')),
                React.createElement("div", { className: "pair" },
                    React.createElement(Input, { label: "Seat limit", type: "number", min: 1, max: 1000, name: "seat_limit", defaultValue: row.seat_limit }),
                    React.createElement(Input, { label: "Total fee (EGP)", type: "number", min: "0", step: ".01", max: 1000000, name: "fee", defaultValue: row.id ? row.fee_minor / 100 : undefined })),
                React.createElement("strong", null, "Class dates \u00B7 Cairo time"),
                dates.map((m, i) => React.createElement("div", { key: i, className: "dates" },
                    ['start', 'end'].map(k => React.createElement(Input, { key: k, label: k === 'start' ? 'Start' : 'End', type: "datetime-local", value: m[k], onChange: e => {
                            const v = e.target.value;
                            setDates(dates.map((x, j) => j === i ? { ...x, [k]: v } : x));
                        } })),
                    React.createElement("button", { className: "iconbtn", type: "button", "aria-label": "Remove date", disabled: dates.length === 1, onClick: () => setDates(dates.filter((_, j) => j !== i)) },
                        React.createElement(Icon, { name: "Trash2" })))),
                React.createElement("button", { className: "link", disabled: dates.length >= 60, type: "button", onClick: () => setDates([...dates, { start: '', end: '' }]) }, "Add another class"),
                React.createElement("label", { className: "field" },
                    "Publication",
                    React.createElement(Select, { label: "Publication", value: state, onChange: e => setState(e.target.value) },
                        React.createElement("option", { value: "draft" }, "Save as draft"),
                        React.createElement("option", { value: "published" }, "Publish and open enrollment"))),
                state === 'published' && React.createElement("small", null, "Publishing locks the schedule and fee. Review every date before saving.")),
            React.createElement(Notice, { error: error }),
            React.createElement("button", { disabled: busy, className: "btn" }, busy ? 'Saving…' : kind === 'groups' && state === 'published' ? 'Publish group' : kind === 'enrollments' ? 'Enroll student' : 'Save')));
}
function Confirm({ item, close }) {
    const { refresh } = useApp(), { run, busy, error } = useAction();
    return React.createElement(Modal, { title: item.title, close: close },
        React.createElement("p", null, item.detail),
        React.createElement(Notice, { error: error }),
        React.createElement("div", { className: "flex gap-3 justify-between" },
            React.createElement("button", { className: "btn outline", onClick: close }, "Go back"),
            React.createElement("button", { className: "btn negative", disabled: busy, onClick: () => run(async () => { await request(item.path, item.body || {}); await refresh(); close(); }) }, "Confirm")));
}
function Table({ cols, children }) {
    const rows = React.Children.map(children, row => React.cloneElement(row, {}, React.Children.map(row.props.children, (cell, index) => React.cloneElement(cell, { 'data-label': cols[index] }))));
    return React.createElement("div", { className: "table-scroll", tabIndex: 0 },
        React.createElement("table", null,
            React.createElement("thead", null,
                React.createElement("tr", null, cols.map(c => React.createElement("th", { key: c }, c)))),
            React.createElement("tbody", null, rows)));
}
function EnrollmentTable({ items, student, show }) {
    const { admin, now } = useApp();
    return items.length ? React.createElement(Table, { cols: [student ? 'Group' : 'Student', 'Ref', 'Fee', 'Status', 'Action'] }, items.map(e => {
        const g = admin.groups.find(g => g.id === e.group_id);
        const person = admin.students.find(s => s.id === e.student_id);
        return React.createElement("tr", { key: e.id },
            React.createElement("td", null,
                React.createElement("strong", null, student ? g.code : person.name),
                React.createElement("small", null, student ? g.title : person.email)),
            React.createElement("td", null,
                "#",
                e.id),
            React.createElement("td", null, money(e.fee_minor)),
            React.createElement("td", null,
                React.createElement(Tag, null, e.status === 'confirmed' ? 'Enrolled' : 'Cancelled')),
            React.createElement("td", null, e.status === 'confirmed' && first(g) > now ? React.createElement("button", { className: "link danger", onClick: () => show({ kind: 'confirm', title: 'Cancel enrollment?', detail: 'Release ' + person.name + '’s seat in ' + g.code + '?', path: '/enrollments/' + e.id + '/cancel' }) }, "Withdraw") : '—'));
    })) : React.createElement("p", null, "No enrollments for this selection.");
}
function Overview({ groups }) {
    const { admin } = useApp();
    const active = groups.filter(g => g.state === 'published');
    const seats = active.reduce((n, g) => n + g.seat_limit, 0);
    const taken = active.reduce((n, g) => n + g.taken, 0);
    const people = new Set(admin.enrollments.filter(e => e.status === 'confirmed' && active.some(g => e.group_id === g.id)).map(e => e.student_id));
    return React.createElement(React.Fragment, null,
        React.createElement("div", { className: "stats" }, [['Students enrolled', people.size], ['Published groups', active.length], ['Seats filled', taken + ' / ' + seats], ['Occupancy', (seats ? Math.round(taken / seats * 100) : 0) + '%']].map(([s, v]) => React.createElement("div", { key: s, className: "panel" },
            React.createElement("small", null, s),
            React.createElement("strong", null, v)))),
        React.createElement("div", { className: "panel" },
            React.createElement("h3", null, "Seat utilization by group"),
            React.createElement("p", null, "Confirmed enrollments compared with available capacity."),
            active.map(g => React.createElement(Link, { className: "chart", to: '/admin/groups?group=' + g.id, key: g.id },
                React.createElement("b", null, g.code),
                React.createElement("progress", { "aria-label": g.title + ' ' + g.code, max: g.seat_limit, value: g.taken }),
                React.createElement("span", null,
                    g.taken,
                    " / ",
                    g.seat_limit))),
            !active.length && React.createElement("p", null, "No published groups match your filters.")));
}
export function Admin() {
    const { admin, now, page, query, go, auth, user } = useApp();
    const [modal, show] = useState(null), [term, setTerm] = useState(''), [course, setCourse] = useState(''), [since, setSince] = useState(''), [state, setState] = useState('');
    const close = () => show(null);
    if (!admin)
        return React.createElement(Empty, { title: "Administrator access required" }, !user ? React.createElement("button", { className: "btn", onClick: () => auth('login') }, "Sign in") : React.createElement(Link, { className: "btn", to: "/" }, "Back to courses"));
    const section = pages.find(p => page.split('/')[2] === p[0]) || pages[0];
    const tab = section[0], overview = tab === 'overview';
    const group = admin.groups.find(g => g.id === Number(query.get('group')));
    const student = admin.students.find(s => s.id === Number(query.get('student')));
    const match = s => s.toLowerCase().includes(term.trim().toLowerCase());
    const groups = admin.groups.filter(g => (!course || g.course_id === Number(course)) && (!since || wall(first(g)).slice(0, 10) >= since) && (!state || state === groupState(g, now)) && match(g.code + ' ' + g.title + ' ' + g.teacher));
    const people = admin.students.filter(s => match(s.name + ' ' + s.email));
    const courses = admin.courses.filter(c => match(c.title));
    const edit = (kind, title, row) => show({ kind, title, row });
    const add = (kind, title, row) => React.createElement("button", { className: "btn small", onClick: () => edit(kind, title, row) },
        React.createElement(Icon, { name: "Plus", size: 17 }),
        title);
    return React.createElement("section", { className: "wrap admin" },
        React.createElement("aside", null,
            React.createElement("small", null, "ADMIN WORKSPACE"),
            pages.map(([id, ic, l]) => React.createElement(Link, { key: id, className: id === tab ? 'active' : '', to: '/admin/' + id },
                React.createElement(Icon, { name: ic }),
                l))),
        React.createElement("div", { className: "min-w-0" },
            React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap" },
                React.createElement("h1", null, section[2]),
                React.createElement("div", { className: "flex gap-2 flex-wrap" },
                    tab === 'courses' && add('courses', 'New course'),
                    tab === 'groups' && add('groups', 'New group'),
                    (tab === 'students' || tab === 'groups' || overview) && add('enrollments', 'Enroll student', group ? { group_id: group.id } : student ? { student_id: student.id } : {}))),
            tab !== 'resources' && React.createElement("div", { className: "adminfilters flex gap-2 flex-wrap items-center" },
                !overview && React.createElement(Search, { label: 'Search ' + tab, value: term, onChange: e => setTerm(e.target.value) }),
                (tab === 'groups' || overview) && React.createElement(React.Fragment, null,
                    React.createElement(Select, { label: "Filter by course", value: course, onChange: e => setCourse(e.target.value) },
                        React.createElement("option", { value: "" }, "All courses"),
                        admin.courses.map(c => React.createElement("option", { key: c.id, value: c.id }, c.title))),
                    tab === 'groups' && React.createElement(Select, { label: "Status", value: state, onChange: e => setState(e.target.value) },
                        React.createElement("option", { value: "" }, "All statuses"),
                        ['Open', 'Full', 'Draft', 'Started', 'Ended', 'Cancelled'].map(s => React.createElement("option", { key: s }, s))),
                    React.createElement("label", { className: "flex items-center gap-2" },
                        "Starts from ",
                        React.createElement("input", { type: "date", value: since, onChange: e => setSince(e.target.value) }))),
                (term || course || since || state) && React.createElement("button", { className: "link", onClick: () => { setTerm(''); setCourse(''); setSince(''); setState(''); } }, "Reset")),
            overview && React.createElement(Overview, { groups: groups }),
            tab === 'courses' && React.createElement(React.Fragment, null,
                React.createElement(Table, { cols: ['Course', 'Level', 'Status', 'Actions'] }, courses.map(c => React.createElement("tr", { key: c.id },
                    React.createElement("td", null,
                        React.createElement("strong", null, c.title)),
                    React.createElement("td", null, c.level),
                    React.createElement("td", null, c.archived ? 'Archived' : 'Active'),
                    React.createElement("td", null,
                        React.createElement("div", { className: "flex gap-3" },
                            React.createElement("button", { className: "link", onClick: () => edit('courses', 'Edit course', c) }, "Edit"),
                            React.createElement("button", { className: "link", onClick: () => show({ kind: 'confirm', title: c.archived ? 'Restore course?' : 'Archive course?', detail: c.title + ' will be ' + (c.archived ? 'listed again.' : 'hidden from the catalog. Enrollment history stays intact.'), path: '/admin/courses/' + c.id + '/archive', body: { archived: !c.archived } }) }, c.archived ? 'Restore' : 'Archive')))))),
                !courses.length && React.createElement("p", null, "No matching courses.")),
            tab === 'groups' && React.createElement(React.Fragment, null,
                group && React.createElement("div", { className: "panel" },
                    React.createElement("div", { className: "flex justify-between items-center" },
                        React.createElement("h3", null,
                            group.code,
                            " \u00B7 ",
                            group.title),
                        React.createElement("button", { onClick: () => go('/admin/groups'), className: "iconbtn", "aria-label": "Close group" },
                            React.createElement(Icon, { name: "X" }))),
                    React.createElement("p", null,
                        group.teacher,
                        " \u00B7 ",
                        group.room,
                        " \u00B7 ",
                        money(group.fee_minor),
                        " \u00B7 Cairo time"),
                    React.createElement(Schedule, { group: group }),
                    React.createElement("h3", null, "Roster & history"),
                    React.createElement(EnrollmentTable, { items: admin.enrollments.filter(e => e.group_id === group.id), show: show })),
                React.createElement(Table, { cols: ['Group', 'First class', 'Seats', 'Status', 'Actions'] }, groups.map(g => React.createElement("tr", { key: g.id },
                    React.createElement("td", null,
                        React.createElement("button", { className: "link", onClick: () => go('/admin/groups?group=' + g.id) }, g.code),
                        React.createElement("small", null, g.title)),
                    React.createElement("td", null,
                        date(first(g)),
                        React.createElement("small", null, slot(g.meetings[0]))),
                    React.createElement("td", null,
                        g.taken,
                        " / ",
                        g.seat_limit),
                    React.createElement("td", null,
                        React.createElement(Tag, null, groupState(g, now))),
                    React.createElement("td", null,
                        React.createElement("div", { className: "flex gap-3 flex-wrap" },
                            g.state === 'draft' ? React.createElement("button", { className: "link", onClick: () => edit('groups', 'Edit draft', g) }, "Edit") : React.createElement("button", { className: "link", onClick: () => go('/admin/groups?group=' + g.id) }, "Roster"),
                            g.state !== 'cancelled' && (first(g) > now || g.state === 'draft') && React.createElement("button", { className: "link danger", onClick: () => show({ kind: 'confirm', title: 'Cancel ' + g.code + '?', detail: 'All confirmed seats in this group will be cancelled. This cannot be undone.', path: '/admin/groups/' + g.id + '/cancel' }) }, "Cancel")))))),
                !groups.length && React.createElement("p", null, "No matching groups.")),
            tab === 'students' && React.createElement(React.Fragment, null,
                student && React.createElement("div", { className: "panel" },
                    React.createElement("div", { className: "flex items-center justify-between" },
                        React.createElement("h3", null,
                            student.name,
                            " \u00B7 History"),
                        React.createElement("button", { onClick: () => go('/admin/students'), className: "iconbtn", "aria-label": "Close student" },
                            React.createElement(Icon, { name: "X" }))),
                    React.createElement(EnrollmentTable, { student: true, items: admin.enrollments.filter(e => e.student_id === student.id), show: show })),
                React.createElement(Table, { cols: ['Name', 'Contact', 'Actions'] }, people.map(s => React.createElement("tr", { key: s.id },
                    React.createElement("td", null,
                        React.createElement("strong", null, s.name)),
                    React.createElement("td", null,
                        s.email,
                        React.createElement("small", null, s.phone)),
                    React.createElement("td", null,
                        React.createElement("div", { className: "flex gap-3" },
                            React.createElement("button", { className: "link", onClick: () => go('/admin/students?student=' + s.id) }, "History"),
                            React.createElement("button", { className: "link", onClick: () => edit('students', 'Edit student', s) }, "Edit")))))),
                !people.length && React.createElement("p", null, "No matching students.")),
            tab === 'resources' && React.createElement("div", { className: "pair" },
                React.createElement("div", { className: "panel" },
                    React.createElement("h3", null, "Rooms"),
                    admin.rooms.map(r => React.createElement("p", { key: r.id },
                        r.name,
                        " \u00B7 ",
                        r.capacity,
                        " seats")),
                    add('rooms', 'Add room')),
                React.createElement("div", { className: "panel" },
                    React.createElement("h3", null, "Teaching team"),
                    admin.teachers.map(t => React.createElement("p", { key: t.id }, t.name)),
                    add('instructors', 'Add teacher')))),
        modal && (modal.kind === 'confirm' ? React.createElement(Confirm, { item: modal, close: close }) : React.createElement(EditDialog, { item: modal, close: close })));
}
