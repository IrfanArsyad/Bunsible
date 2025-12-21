import { useState, useEffect } from 'react';
import { Settings, User, Key, Bell, Database, Loader2, Check, Send, AlertCircle } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
  Button,
  Input,
  Label,
  Separator,
} from '@/components/ui';
import { useAuthStore } from '@/stores';
import { authApi, notificationApi } from '@/services/api';
import type { NotificationSetting } from '@/types';

export function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'notifications' | 'system'>('profile');

  // Profile form
  const [profileForm, setProfileForm] = useState({
    email: user?.email || '',
    full_name: user?.full_name || '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // Password form
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Notification settings
  const [notificationSettings, setNotificationSettings] = useState<NotificationSetting | null>(null);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationSaving, setNotificationSaving] = useState(false);
  const [notificationSuccess, setNotificationSuccess] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [telegramTesting, setTelegramTesting] = useState(false);
  const [telegramTestResult, setTelegramTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Load notification settings when tab changes
  useEffect(() => {
    if (activeTab === 'notifications' && !notificationSettings) {
      loadNotificationSettings();
    }
  }, [activeTab]);

  const loadNotificationSettings = async () => {
    setNotificationLoading(true);
    try {
      const settings = await notificationApi.getSettings();
      setNotificationSettings(settings);
    } catch (err) {
      console.error('Failed to load notification settings:', err);
      setNotificationError('Failed to load settings');
    } finally {
      setNotificationLoading(false);
    }
  };

  const handleNotificationSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notificationSettings) return;

    setNotificationSaving(true);
    setNotificationSuccess(false);
    setNotificationError('');

    try {
      const updated = await notificationApi.updateSettings({
        telegram_enabled: notificationSettings.telegram_enabled,
        telegram_chat_id: notificationSettings.telegram_chat_id || undefined,
        telegram_bot_token: notificationSettings.telegram_bot_token || undefined,
        notify_on_start: notificationSettings.notify_on_start,
        notify_on_success: notificationSettings.notify_on_success,
        notify_on_failure: notificationSettings.notify_on_failure,
        notify_schedule: notificationSettings.notify_schedule,
      });
      setNotificationSettings(updated);
      setNotificationSuccess(true);
      setTimeout(() => setNotificationSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save notification settings:', err);
      setNotificationError('Failed to save settings');
    } finally {
      setNotificationSaving(false);
    }
  };

  const handleTelegramTest = async () => {
    if (!notificationSettings?.telegram_bot_token || !notificationSettings?.telegram_chat_id) {
      setTelegramTestResult({ success: false, message: 'Bot Token and Chat ID are required' });
      return;
    }

    setTelegramTesting(true);
    setTelegramTestResult(null);

    try {
      const result = await notificationApi.testTelegram(
        notificationSettings.telegram_bot_token,
        notificationSettings.telegram_chat_id
      );
      setTelegramTestResult(result);
    } catch (err) {
      console.error('Failed to test Telegram:', err);
      setTelegramTestResult({ success: false, message: 'Failed to send test message' });
    } finally {
      setTelegramTesting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(false);

    try {
      const updated = await authApi.updateMe({
        email: profileForm.email,
        full_name: profileForm.full_name || undefined,
      });
      setUser(updated);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to update profile:', err);
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);

    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError('Passwords do not match');
      return;
    }

    if (passwordForm.new_password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return;
    }

    setPasswordSaving(true);

    try {
      await authApi.updateMe({
        password: passwordForm.new_password,
      });
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
      setPasswordSuccess(true);
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to change password:', err);
      setPasswordError('Failed to change password');
    } finally {
      setPasswordSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Key },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'system', label: 'System', icon: Database },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3">
        <Settings className="h-6 w-6" />
        <h1 className="text-2xl font-bold">Settings</h1>
      </div>

      {/* Tabs - horizontal scroll on mobile */}
      <div className="flex overflow-x-auto pb-2 mb-4 gap-2 md:gap-1 scrollbar-hide">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-shrink-0 flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground'
            }`}
          >
            <tab.icon className="mr-2 h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="max-w-2xl">
          {activeTab === 'profile' && (
            <Card>
              <CardHeader>
                <CardTitle>Profile Settings</CardTitle>
                <CardDescription>
                  Update your personal information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      value={user?.username || ''}
                      disabled
                      className="bg-muted"
                    />
                    <p className="text-xs text-muted-foreground">Username cannot be changed</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="full_name">Full Name</Label>
                    <Input
                      id="full_name"
                      value={profileForm.full_name}
                      onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                      placeholder="Enter your full name"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <Button type="submit" disabled={profileSaving}>
                      {profileSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Save Changes
                    </Button>
                    {profileSuccess && (
                      <span className="text-sm text-green-600 flex items-center">
                        <Check className="h-4 w-4 mr-1" />
                        Saved!
                      </span>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'security' && (
            <Card>
              <CardHeader>
                <CardTitle>Security Settings</CardTitle>
                <CardDescription>
                  Manage your password and security preferences
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Change Password</h3>
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    {passwordError && (
                      <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg">
                        {passwordError}
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="new_password">New Password</Label>
                      <Input
                        id="new_password"
                        type="password"
                        value={passwordForm.new_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                        required
                        placeholder="Enter new password"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="confirm_password">Confirm New Password</Label>
                      <Input
                        id="confirm_password"
                        type="password"
                        value={passwordForm.confirm_password}
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                        required
                        placeholder="Confirm new password"
                      />
                    </div>

                    <div className="flex items-center space-x-2">
                      <Button type="submit" disabled={passwordSaving}>
                        {passwordSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Change Password
                      </Button>
                      {passwordSuccess && (
                        <span className="text-sm text-green-600 flex items-center">
                          <Check className="h-4 w-4 mr-1" />
                          Password changed!
                        </span>
                      )}
                    </div>
                  </form>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-medium mb-2">Account Information</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Role</span>
                      <span className="capitalize font-medium">{user?.role}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Account Status</span>
                      <span className={user?.is_active ? 'text-green-600' : 'text-red-600'}>
                        {user?.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Last Login</span>
                      <span>{user?.last_login ? new Date(user.last_login).toLocaleString() : 'N/A'}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader>
                <CardTitle>Telegram Notifications</CardTitle>
                <CardDescription>
                  Receive job notifications via Telegram
                </CardDescription>
              </CardHeader>
              <CardContent>
                {notificationLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <form onSubmit={handleNotificationSave} className="space-y-6">
                    {notificationError && (
                      <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg flex items-center">
                        <AlertCircle className="h-4 w-4 mr-2" />
                        {notificationError}
                      </div>
                    )}

                    {/* Enable Telegram */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Enable Telegram</p>
                        <p className="text-sm text-muted-foreground">Send notifications to Telegram</p>
                      </div>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input accent-primary"
                        checked={notificationSettings?.telegram_enabled || false}
                        onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, telegram_enabled: e.target.checked } : null)}
                      />
                    </div>

                    <Separator />

                    {/* Telegram Configuration */}
                    <div className="space-y-4">
                      <h3 className="text-sm font-medium">Telegram Configuration</h3>

                      <div className="space-y-2">
                        <Label htmlFor="telegram_bot_token">Bot Token</Label>
                        <Input
                          id="telegram_bot_token"
                          type="password"
                          value={notificationSettings?.telegram_bot_token || ''}
                          onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, telegram_bot_token: e.target.value } : null)}
                          placeholder="Enter your Telegram bot token"
                        />
                        <p className="text-xs text-muted-foreground">
                          Get a bot token from @BotFather on Telegram
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="telegram_chat_id">Chat ID / Group ID</Label>
                        <Input
                          id="telegram_chat_id"
                          value={notificationSettings?.telegram_chat_id || ''}
                          onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, telegram_chat_id: e.target.value } : null)}
                          placeholder="Enter chat ID (e.g., -1001234567890)"
                        />
                        <p className="text-xs text-muted-foreground">
                          Use @userinfobot or @getidsbot to get your chat/group ID
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleTelegramTest}
                        disabled={telegramTesting || !notificationSettings?.telegram_bot_token || !notificationSettings?.telegram_chat_id}
                      >
                        {telegramTesting ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="mr-2 h-4 w-4" />
                        )}
                        Test Connection
                      </Button>

                      {telegramTestResult && (
                        <div className={`text-sm p-3 rounded-lg flex items-center ${
                          telegramTestResult.success
                            ? 'bg-green-500/10 text-green-600'
                            : 'bg-destructive/10 text-destructive'
                        }`}>
                          {telegramTestResult.success ? (
                            <Check className="h-4 w-4 mr-2" />
                          ) : (
                            <AlertCircle className="h-4 w-4 mr-2" />
                          )}
                          {telegramTestResult.message}
                        </div>
                      )}
                    </div>

                    <Separator />

                    {/* Notification Events */}
                    <div className="space-y-4">
                      <h3 className="text-sm font-medium">Notification Events</h3>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm">Job Started</p>
                          <p className="text-xs text-muted-foreground">Notify when a job starts running</p>
                        </div>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-primary"
                          checked={notificationSettings?.notify_on_start || false}
                          onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, notify_on_start: e.target.checked } : null)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm">Job Completed</p>
                          <p className="text-xs text-muted-foreground">Notify when a job completes successfully</p>
                        </div>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-primary"
                          checked={notificationSettings?.notify_on_success || false}
                          onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, notify_on_success: e.target.checked } : null)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm">Job Failed</p>
                          <p className="text-xs text-muted-foreground">Notify when a job fails</p>
                        </div>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-primary"
                          checked={notificationSettings?.notify_on_failure || false}
                          onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, notify_on_failure: e.target.checked } : null)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm">Scheduled Jobs</p>
                          <p className="text-xs text-muted-foreground">Notify when scheduled jobs run</p>
                        </div>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-input accent-primary"
                          checked={notificationSettings?.notify_schedule || false}
                          onChange={(e) => setNotificationSettings(prev => prev ? { ...prev, notify_schedule: e.target.checked } : null)}
                        />
                      </div>
                    </div>

                    <Separator />

                    <div className="flex items-center space-x-2">
                      <Button type="submit" disabled={notificationSaving}>
                        {notificationSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save Settings
                      </Button>
                      {notificationSuccess && (
                        <span className="text-sm text-green-600 flex items-center">
                          <Check className="h-4 w-4 mr-1" />
                          Saved!
                        </span>
                      )}
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'system' && (
            <Card>
              <CardHeader>
                <CardTitle>System Settings</CardTitle>
                <CardDescription>
                  System configuration and information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-medium mb-4">System Information</h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">Application</span>
                        <span className="font-medium">Bunsible</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">Version</span>
                        <span>1.0.0</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">UI Framework</span>
                        <span>React + shadcn/ui</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">Backend</span>
                        <span>FastAPI + SQLAlchemy</span>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-lg font-medium mb-4">Ansible Configuration</h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">Playbooks Directory</span>
                        <span className="font-mono text-xs break-all">./data/playbooks</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">Inventory Directory</span>
                        <span className="font-mono text-xs break-all">./data/inventories</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-muted-foreground">Roles Directory</span>
                        <span className="font-mono text-xs break-all">./data/roles</span>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <p className="text-sm text-muted-foreground italic">
                    Advanced system settings will be available in a future update.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
      </div>
    </div>
  );
}
