import React from "react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import type { useSecuritySettingsState } from "../hooks/useSecuritySettingsState";

export interface SecurityCredentialsCardProps {
  security: ReturnType<typeof useSecuritySettingsState>;
}

export const SecurityCredentialsCard: React.FC<SecurityCredentialsCardProps> = ({ security }) => {
  const { errors } = security.passwordForm.formState;

  return (
    <Card className="space-y-3.5 p-4">
      <div className="border-b border-[#F0F0F2] pb-2.5 dark:border-[#202326]">
        <h2 className="text-sm font-semibold text-foreground">Change Password</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Update your sign-in password. You will be asked to sign in again afterward.
        </p>
      </div>
      <form className="space-y-3" onSubmit={security.handlePasswordSubmit}>
        <div>
          <label className="mb-1 block text-xs font-medium text-foreground" htmlFor="settings-current-password">
            Current Password
          </label>
          <Input
            id="settings-current-password"
            placeholder="Current password"
            type="password"
            {...security.passwordForm.register("currentPassword")}
          />
          {errors.currentPassword?.message ? (
            <p className="mt-1 text-xs font-medium text-[#C2413A] dark:text-[#D7685C]" role="alert">
              {errors.currentPassword.message}
            </p>
          ) : null}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-foreground" htmlFor="settings-new-password">
            New Password
          </label>
          <Input
            id="settings-new-password"
            placeholder="At least 8 characters"
            type="password"
            {...security.passwordForm.register("newPassword")}
          />
          {errors.newPassword?.message ? (
            <p className="mt-1 text-xs font-medium text-[#C2413A] dark:text-[#D7685C]" role="alert">
              {errors.newPassword.message}
            </p>
          ) : null}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-foreground" htmlFor="settings-confirm-password">
            Confirm New Password
          </label>
          <Input
            id="settings-confirm-password"
            placeholder="Confirm new password"
            type="password"
            {...security.passwordForm.register("confirmPassword")}
          />
          {errors.confirmPassword?.message ? (
            <p className="mt-1 text-xs font-medium text-[#C2413A] dark:text-[#D7685C]" role="alert">
              {errors.confirmPassword.message}
            </p>
          ) : null}
        </div>
        <Button disabled={security.passwordMutation.isPending} type="submit" variant="secondary">
          {security.passwordMutation.isPending ? "Updating..." : "Change Password"}
        </Button>
        {security.passwordMessage ? (
          <p className="text-xs font-medium text-[#16803C] dark:text-[#3FA66F]">{security.passwordMessage}</p>
        ) : null}
        {security.passwordError ? (
          <p className="text-xs font-medium text-[#C2413A] dark:text-[#D7685C]">{security.passwordError}</p>
        ) : null}
      </form>
    </Card>
  );
};
