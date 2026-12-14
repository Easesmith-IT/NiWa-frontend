import React from "react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import type { useOperatorProfileState } from "../hooks/useOperatorProfileState";

export interface OperatorProfileCardProps {
  profile: ReturnType<typeof useOperatorProfileState>;
}

export const OperatorProfileCard: React.FC<OperatorProfileCardProps> = ({ profile }) => {
  const nameError = profile.profileForm.formState.errors.name?.message;

  return (
    <Card className="space-y-3.5 p-4">
      <div className="border-b border-[#F0F0F2] pb-2.5 dark:border-[#202326]">
        <h2 className="text-sm font-semibold text-foreground">Your Profile</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Update the display name shown to your team across chats and orders.
        </p>
      </div>
      <div className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-xs space-y-1 dark:border-[#292C2F] dark:bg-[#17191B]">
        <p className="text-muted-foreground">
          Email:{" "}
          <span className="font-mono font-medium text-foreground">
            {profile.profileQuery.data?.user.email ?? "Loading..."}
          </span>
        </p>
        <p className="text-muted-foreground">
          Role:{" "}
          <span className="font-semibold text-foreground capitalize">
            {profile.profileQuery.data?.user.platformRole?.toLowerCase().replace(/_/g, " ") ?? "..."}
          </span>
        </p>
      </div>
      <form className="space-y-3" onSubmit={profile.handleProfileSubmit}>
        <div>
          <label className="mb-1 block text-xs font-medium text-foreground" htmlFor="profile-display-name">
            Display Name
          </label>
          <Input
            id="profile-display-name"
            placeholder="Your name"
            {...profile.profileForm.register("name")}
          />
          {nameError ? (
            <p className="mt-1 text-xs font-medium text-[#C2413A] dark:text-[#D7685C]" role="alert">
              {nameError}
            </p>
          ) : null}
        </div>
        <Button disabled={profile.profileMutation.isPending} type="submit" variant="primary">
          {profile.profileMutation.isPending ? "Saving..." : "Save Profile"}
        </Button>
        {profile.profileMessage ? (
          <p className="text-xs font-medium text-[#16803C] dark:text-[#3FA66F]">{profile.profileMessage}</p>
        ) : null}
        {profile.profileError ? (
          <p className="text-xs font-medium text-[#C2413A] dark:text-[#D7685C]">{profile.profileError}</p>
        ) : null}
      </form>
    </Card>
  );
};
