import React, { useEffect, useMemo, useState, useRef } from "react";
import Api from "../api";
import Header from "../components/header/Header";
import "../components/admin/admin.css";

const ROLE_OPTIONS = ["analyst", "manager", "admin"];

// Accept v4 and non-version-specific UUIDs (looser to match backend validator)
const UUIDish =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{1,4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Modal({ open, title, onClose, children }) {
  const escRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal__header">
          <h3 className="modal__title">{title}</h3>
          <button className="button ghost sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");

  const [createForm, setCreateForm] = useState({
    username: "",
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    role: "analyst",
    managerId: "",
    groupName: "",
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState("");

  const loadUsers = async (opts = {}) => {
    setLoadingList(true);
    setError("");
    try {
      const params = { page, limit };
      const q = (opts.search ?? search).trim();
      if (q) params.search = q;
      const resp = await Api.adminListUsers(params);
      setUsers(resp.users || []);
      setTotalPages(resp.pagination?.totalPages || 1);
    } catch (e) {
      setError(e.message || "Failed to fetch users");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const normalizeAndShowError = (e, fallback = "Validation failed") => {
    const data = e?.data || e?.response?.data || {};
    const details = e?.details || data?.details;

    if (Array.isArray(details) && details.length) {
      const msg = details
        .map((d) => {
          const field = d.path || d.param || "field";
          const m = d.message || d.msg || "Invalid";
          return `${field}: ${m}`;
        })
        .join("; ");
      setError(msg);
    } else if (data?.error || data?.message) {
      setError(data.error || data.message || fallback);
    } else if (e?.message) {
      setError(e.message || fallback);
    } else {
      setError(fallback);
    }
  };

  const onCreate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      // Only send managerId if it looks like a UUID; otherwise null
      const mid = (createForm.managerId || "").trim();
      const safeManagerId = mid && UUIDish.test(mid) ? mid : null;

      const payload = {
        username: createForm.username.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        role: createForm.role,
        managerId: safeManagerId,
        groupName: createForm.groupName?.trim() || null,
      };

      await Api.adminCreateUser(payload);

      setCreateForm({
        username: "",
        email: "",
        password: "",
        firstName: "",
        lastName: "",
        role: "analyst",
        managerId: "",
        groupName: "",
      });
      setPage(1);
      await loadUsers({ search: "" });
      alert("User created.");
    } catch (e) {
      normalizeAndShowError(e, "Failed to create user");
    } finally {
      setLoading(false);
    }
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setEditForm({
      username: u.username || "",
      email: u.email || "",
      firstName: u.firstName || "",
      lastName: u.lastName || "",
      role: u.role || "analyst",
      status: u.isActive ? "active" : "inactive",
      managerId: u.managerId || "",
      groupName: u.groupName || "",
      newPassword: "",
    });
    setModalOpen(true);
  };

  const closeEdit = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingUser(null);
    setEditForm(null);
    setSaving(false);
  };

  const saveEdit = async () => {
    if (!editingUser || !editForm) return;
    setSaving(true);
    try {
      const mid = (editForm.managerId || "").trim();
      const safeManagerId = mid && UUIDish.test(mid) ? mid : null;

      const updatePayload = {
        username: editForm.username?.trim(),
        email: editForm.email?.trim(),
        firstName: editForm.firstName?.trim(),
        lastName: editForm.lastName?.trim(),
        role: editForm.role,
        isActive: editForm.status === "active",
        managerId: safeManagerId,
        groupName: editForm.groupName?.trim() || null,
      };
      Object.keys(updatePayload).forEach(
        (k) => updatePayload[k] === undefined && delete updatePayload[k]
      );

      await Api.adminUpdateUser(editingUser.id, updatePayload);

      if (editForm.newPassword && editForm.newPassword.length >= 8) {
        await Api.adminResetPassword(editingUser.id, editForm.newPassword);
      }

      await loadUsers();
      closeEdit();
    } catch (e) {
      normalizeAndShowError(e, "Failed to save changes");
      setSaving(false);
    }
  };

  const canPrev = page > 1;
  const canNext = page < totalPages;
  const rows = useMemo(() => users || [], [users]);

  return (
    <>
      <Header />

      <div className="admin-page">
        <div className="page-container">
          <h1 className="page__title">User Management</h1>
          <p className="page__subtitle">Click a user to edit their details.</p>

        <section className="panel">
          <div className="panel__title">All Users</div>

          <div className="toolbar">
            <input
              className="input"
              placeholder="Search by username / email / group"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (setPage(1), loadUsers())}
              style={{ flex: 1, minWidth: 220 }}
            />
            <button className="button" onClick={() => { setPage(1); loadUsers(); }}>Search</button>
            <button className="button" onClick={() => { setSearch(""); setPage(1); loadUsers({ search: "" }); }}>
              Reset
            </button>
          </div>

          {error && <div style={{ color: "#c62828", marginBottom: 8 }}>{error}</div>}

          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>First</th>
                  <th>Last</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Group</th>
                </tr>
              </thead>
              <tbody>
                {loadingList ? (
                  <tr><td colSpan={7} style={{ padding: 16 }}>Loading…</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 16 }}>No users found.</td></tr>
                ) : (
                  rows.map((u) => (
                    <tr key={u.id} className="row-clickable" onClick={() => openEdit(u)}>
                      <td>{u.username}</td>
                      <td>{u.email}</td>
                      <td>{u.firstName}</td>
                      <td>{u.lastName}</td>
                      <td>{u.role}</td>
                      <td>{u.isActive ? "Active" : "Inactive"}</td>
                      <td>{u.groupName || ""}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="toolbar" style={{ justifyContent: "flex-end", marginTop: 12 }}>
            <button className="button" disabled={!canPrev} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <span style={{ padding: "0 8px" }}>Page {page} / {totalPages}</span>
            <button className="button" disabled={!canNext} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </section>

        <section className="panel">
          <div className="panel__title">Create New User</div>

          <form className="admin-form" autoComplete="off" onSubmit={onCreate}>
            <input
              className="input"
              placeholder="Username *"
              value={createForm.username}
              onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
              required
              minLength={3}
              autoComplete="off"
            />
            <input
              className="input"
              type="email"
              placeholder="Email *"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              required
              autoComplete="off"
            />
            <input
              className="input"
              placeholder="First name *"
              value={createForm.firstName}
              onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })}
              required
              autoComplete="off"
            />
            <input
              className="input"
              placeholder="Last name *"
              value={createForm.lastName}
              onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })}
              required
              autoComplete="off"
            />
            <input
              className="input"
              type="password"
              placeholder="Password *"
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              required
              minLength={8}
              autoComplete="new-password"
            />
            <select
              className="select"
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
            >
              {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <input
              className="input"
              placeholder="Manager ID (optional)"
              value={createForm.managerId}
              onChange={(e) => setCreateForm({ ...createForm, managerId: e.target.value })}
              autoComplete="off"
            />
            <input
              className="input"
              placeholder="Group name (optional)"
              value={createForm.groupName}
              onChange={(e) => setCreateForm({ ...createForm, groupName: e.target.value })}
              autoComplete="off"
            />

            <div className="submit-row full">
              <button className="button primary" type="submit" disabled={loading}>
                {loading ? "Creating…" : "Create User"}
              </button>
            </div>
          </form>
        </section>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingUser ? `Edit: ${editingUser.username}` : "Edit user"}
        onClose={saving ? () => {} : closeEdit}
      >
        {editForm && (
          <div className="edit-grid">
            <div className="field">
              <label className="cell-label">Username</label>
              <input
                className="input"
                value={editForm.username}
                onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="cell-label">Email</label>
              <input
                className="input"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="cell-label">First name</label>
              <input
                className="input"
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="cell-label">Last name</label>
              <input
                className="input"
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="cell-label">Role</label>
              <select
                className="select"
                value={editForm.role}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="cell-label">Account status</label>
              <select
                className="select"
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="field">
              <label className="cell-label">Manager ID</label>
              <input
                className="input"
                value={editForm.managerId}
                onChange={(e) => setEditForm({ ...editForm, managerId: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="cell-label">Group name</label>
              <input
                className="input"
                value={editForm.groupName}
                onChange={(e) => setEditForm({ ...editForm, groupName: e.target.value })}
              />
            </div>

            <div className="field full">
              <label className="cell-label">New password (optional)</label>
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={editForm.newPassword}
                onChange={(e) => setEditForm({ ...editForm, newPassword: e.target.value })}
              />
              <div className="hint">Leave blank to keep the current password.</div>
            </div>

            <div className="modal__footer">
              <button className="button ghost" onClick={closeEdit} disabled={saving}>
                Cancel
              </button>
              <button className="button primary" onClick={saveEdit} disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}






