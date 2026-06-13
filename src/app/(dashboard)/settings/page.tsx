import type { Metadata } from "next";

import { requireSession } from "@/lib/auth/server-session";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/page-header";
import { AppearanceForm } from "@/components/settings/appearance-form";
import { ChangePasswordForm } from "@/components/settings/change-password-form";
import { DangerZone } from "@/components/settings/danger-zone";
import { ProfileForm } from "@/components/settings/profile-form";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const session = await requireSession();
  const user = session.user;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Settings"
        description="Manage your profile, account security, and appearance."
      />

      <Tabs defaultValue="profile" className="gap-6">
        <TabsList className="w-full max-w-md">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="danger">Danger</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="max-w-2xl">
          <ProfileForm
            user={{
              name: user.name,
              email: user.email,
              image: user.image,
            }}
          />
        </TabsContent>

        <TabsContent value="account" className="max-w-2xl">
          <ChangePasswordForm />
        </TabsContent>

        <TabsContent value="appearance" className="max-w-2xl">
          <AppearanceForm />
        </TabsContent>

        <TabsContent value="danger" className="max-w-2xl">
          <DangerZone user={{ email: user.email }} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
