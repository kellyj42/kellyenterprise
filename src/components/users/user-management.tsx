"use client";

import { useActionState, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createUser,
  deleteUser,
  updateUser,
} from "../../../app/(app)/users/actions";
import { initialFormActionState } from "@/lib/form-action-state";
import { USER_ROLES } from "@/schemas/user";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

function ActionMessage({
  error,
  message,
}: {
  error: boolean;
  message: string;
}) {
  if (!message) return null;

  return (
    <p
      role={error ? "alert" : "status"}
      className={`text-sm ${error ? "text-red-600" : "text-emerald-700"}`}
    >
      {message}
    </p>
  );
}

function UserModal({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
        aria-describedby="user-modal-description"
        className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="user-modal-title" className="text-lg font-bold text-gray-900">
              {title}
            </h2>
            <p id="user-modal-description" className="mt-1 text-sm text-gray-500">
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function RoleSelect({
  user,
  disabled,
}: {
  user?: UserRecord;
  disabled?: boolean;
}) {
  return (
    <div>
      <label
        className="mb-1 block text-xs font-semibold text-gray-700"
        htmlFor={user ? `role-${user.id}` : "new-user-role"}
      >
        Role
      </label>
      <select
        id={user ? `role-${user.id}` : "new-user-role"}
        name="role"
        defaultValue={user?.role ?? "CASHIER"}
        disabled={disabled}
        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none disabled:bg-gray-100"
      >
        {user && !USER_ROLES.some((role) => role === user.role) && (
          <option value={user.role}>{user.role}</option>
        )}
        {USER_ROLES.map((role) => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
      </select>
      {user && disabled && (
        <input type="hidden" name="role" value={user.role} />
      )}
    </div>
  );
}

function CreateUserModal({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState(
    createUser,
    initialFormActionState
  );

  useEffect(() => {
    if (state.message && !state.error) onClose();
  }, [state, onClose]);

  return (
    <UserModal
      title="Add user"
      description="Create an account with an initial password and assigned role."
      onClose={onClose}
    >
      <form action={action} className="space-y-4">
        <Input
          id="new-user-name"
          name="name"
          label="Full name"
          autoComplete="name"
          minLength={2}
          maxLength={100}
          required
        />
        <Input
          id="new-user-email"
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
        />
        <Input
          id="new-user-password"
          name="password"
          label="Initial password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
        />
        <RoleSelect />
        <ActionMessage error={state.error} message={state.message} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating..." : "Create user"}
          </Button>
        </div>
      </form>
    </UserModal>
  );
}

function EditUserModal({
  user,
  isCurrentUser,
  onClose,
}: {
  user: UserRecord;
  isCurrentUser: boolean;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(
    updateUser,
    initialFormActionState
  );

  useEffect(() => {
    if (state.message && !state.error) onClose();
  }, [state, onClose]);

  return (
    <UserModal
      title="Edit user"
      description={`Update account details for ${user.name}.`}
      onClose={onClose}
    >
      <form action={action} className="space-y-4">
        <input type="hidden" name="userId" value={user.id} />
        <Input
          id={`name-${user.id}`}
          name="name"
          label="Full name"
          defaultValue={user.name}
          autoComplete="name"
          minLength={2}
          maxLength={100}
          required
        />
        <Input
          id={`email-${user.id}`}
          name="email"
          label="Email"
          type="email"
          defaultValue={user.email}
          autoComplete="email"
          maxLength={254}
          required
        />
        <RoleSelect user={user} disabled={isCurrentUser} />
        <div>
          <label
            className="mb-1 block text-xs font-semibold text-gray-700"
            htmlFor={`active-${user.id}`}
          >
            Account status
          </label>
          <select
            id={`active-${user.id}`}
            name="isActive"
            defaultValue={String(user.isActive)}
            disabled={isCurrentUser}
            className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-amber-500 focus:outline-none disabled:bg-gray-100"
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          {isCurrentUser && (
            <input type="hidden" name="isActive" value={String(user.isActive)} />
          )}
        </div>
        <Input
          id={`password-${user.id}`}
          name="password"
          label="New password (optional)"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          placeholder="Leave blank to keep current"
        />
        {isCurrentUser && (
          <p className="text-xs text-gray-500">
            You can edit your details, but not your own role or status.
          </p>
        )}
        <ActionMessage error={state.error} message={state.message} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </UserModal>
  );
}

function DeleteUserButton({ user }: { user: UserRecord }) {
  const [state, action, pending] = useActionState(
    deleteUser,
    initialFormActionState
  );

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Permanently delete ${user.name} (${user.email})? Historical records will be kept, but their user attribution will be cleared.`
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="userId" value={user.id} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`Delete ${user.name}`}
        title="Delete user"
        className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      {state.message && (
        <span className="sr-only" role={state.error ? "alert" : "status"}>
          {state.message}
        </span>
      )}
    </form>
  );
}

export function UserManagement({
  users,
  currentUserId,
}: {
  users: UserRecord[];
  currentUserId: string;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">User accounts</h2>
            <p className="mt-1 text-sm text-gray-500">
              {users.length} {users.length === 1 ? "user" : "users"}
            </p>
          </div>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />
            Add user
          </Button>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">User</th>
                  <th className="px-6 py-3 font-semibold">Role</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((user) => {
                  const isCurrentUser = user.id === currentUserId;
                  return (
                    <tr key={user.id}>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-gray-900">{user.name}</p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {user.email}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            user.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {user.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingUser(user)}
                            aria-label={`Edit ${user.name}`}
                            title="Edit user"
                            className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {!isCurrentUser && <DeleteUserButton user={user} />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-6 py-10 text-center text-sm text-gray-500"
                    >
                      No users found. Add a user to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {showCreate && (
        <CreateUserModal onClose={() => setShowCreate(false)} />
      )}
      {editingUser && (
        <EditUserModal
          key={editingUser.id}
          user={editingUser}
          isCurrentUser={editingUser.id === currentUserId}
          onClose={() => setEditingUser(null)}
        />
      )}
    </div>
  );
}
