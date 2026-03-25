import {Component, inject, signal} from '@angular/core';
import {Router} from '@angular/router';
import {TranslocoDirective} from '@jsverse/transloco';

import {LayoutService} from '../layout-main/service/app.layout.service';
import {UserService} from '../../../../features/settings/user-management/user.service';
import {User} from '../../../../features/settings/user-management/user.service';
import {
  SettingsSection,
  SettingsTab,
  SidebarNavItem,
  SettingsGroup,
} from '../../../../features/settings/settings.component';

// ── Section components ───────────────────────────────────────────────────────
import {GlobalPreferencesComponent} from '../../../../features/settings/global-preferences/global-preferences.component';
import {UserManagementComponent} from '../../../../features/settings/user-management/user-management.component';
import {AuthenticationSettingsComponent} from '../../../../core/security/oauth2-management/authentication-settings.component';
import {ViewPreferencesParentComponent} from '../../../../features/settings/view-preferences-parent/view-preferences-parent.component';
import {ReaderPreferences} from '../../../../features/settings/reader-preferences/reader-preferences.component';
import {FileNamingPatternComponent} from '../../../../features/settings/file-naming-pattern/file-naming-pattern.component';
import {TaskManagementComponent} from '../../../../features/settings/task-management/task-management.component';
import {AuditLogsComponent} from '../../../../features/settings/audit-logs/audit-logs.component';
import {OpdsSettings} from '../../../../features/settings/opds-settings/opds-settings';
import {MetadataSettingsComponent} from '../../../../features/settings/metadata-settings/metadata-settings-component';
import {DeviceSettingsComponent} from '../../../../features/settings/device-settings/device-settings-component';
import {LibraryMetadataSettingsComponent} from '../../../../features/settings/library-metadata-settings/library-metadata-settings.component';
import {EmailV2Component} from '../../../../features/settings/email-v2/email-v2.component';
import {AppearanceSettingsComponent} from '../../../../features/settings/appearance-settings/appearance-settings.component';
import {UserStatsComponent} from '../../../../features/stats/component/user-stats/user-stats.component';
import {LibraryStatsComponent} from '../../../../features/stats/component/library-stats/library-stats.component';

const TAB_DEFAULT_SECTION: Record<SettingsTab, SettingsSection> = {
  [SettingsTab.Reading]:      SettingsSection.Display,
  [SettingsTab.Metadata]:     SettingsSection.Providers,
  [SettingsTab.UsersAccess]:  SettingsSection.Users,
  [SettingsTab.Integrations]: SettingsSection.Email,
  [SettingsTab.System]:       SettingsSection.General,
};

@Component({
  selector: 'app-settings-overlay',
  standalone: true,
  templateUrl: './settings-overlay.component.html',
  styleUrl: './settings-overlay.component.scss',
  imports: [
    TranslocoDirective,
    GlobalPreferencesComponent,
    UserManagementComponent,
    AuthenticationSettingsComponent,
    ViewPreferencesParentComponent,
    ReaderPreferences,
    MetadataSettingsComponent,
    DeviceSettingsComponent,
    FileNamingPatternComponent,
    OpdsSettings,
    LibraryMetadataSettingsComponent,
    TaskManagementComponent,
    AuditLogsComponent,
    EmailV2Component,
    AppearanceSettingsComponent,
    UserStatsComponent,
    LibraryStatsComponent,
  ],
})
export class SettingsOverlayComponent {
  protected readonly layoutService = inject(LayoutService);
  protected readonly userService = inject(UserService);
  private readonly router = inject(Router);

  readonly SettingsSection = SettingsSection;
  readonly SettingsTab = SettingsTab;

  activeTab = signal<SettingsTab>(SettingsTab.Reading);
  activeSection = signal<SettingsSection>(SettingsSection.Display);

  close(): void { this.layoutService.closeSettings(); }

  activateSection(tab: SettingsTab, item: SidebarNavItem): void {
    if (item.navRoute) {
      this.layoutService.closeSettings();
      this.router.navigate([item.navRoute]);
      return;
    }
    this.activeTab.set(tab);
    this.activeSection.set(item.section);
  }

  settingsGroups(currentUser: User): SettingsGroup[] {
    const p = currentUser.permissions;
    const groups: SettingsGroup[] = [];

    groups.push({
      tab: SettingsTab.Reading,
      tabKey: 'reading',
      items: [
        {section: SettingsSection.Display,     icon: 'pi-desktop',   labelKey: 'display'},
        {section: SettingsSection.ReaderPrefs, icon: 'pi-book',      labelKey: 'readerPreferences'},
        {section: SettingsSection.Appearance,  icon: 'pi-palette',   labelKey: 'appearance'},
        ...(p.canAccessUserStats || p.admin
          ? [{section: SettingsSection.ReadingStats, icon: 'pi-chart-bar', labelKey: 'readingStats'}]
          : []),
      ],
    });

    if (p.admin || p.canManageMetadataConfig) {
      groups.push({
        tab: SettingsTab.Metadata,
        tabKey: 'metadata',
        items: [
          {section: SettingsSection.Providers,        icon: 'pi-sliders-h', labelKey: 'providers'},
          {section: SettingsSection.LibraryOverrides, icon: 'pi-database',  labelKey: 'libraryOverrides'},
          {section: SettingsSection.FileNaming,       icon: 'pi-sitemap',   labelKey: 'fileNaming'},
          ...(p.admin || p.canManageMetadataConfig
            ? [{section: SettingsSection.MetadataManager, icon: 'pi-sparkles', labelKey: 'metadataManager', navRoute: '/metadata-manager'}]
            : []),
        ],
      });
    }

    if (p.admin) {
      groups.push({
        tab: SettingsTab.UsersAccess,
        tabKey: 'usersAccess',
        items: [
          {section: SettingsSection.Users,          icon: 'pi-users', labelKey: 'users'},
          {section: SettingsSection.Authentication, icon: 'pi-lock',  labelKey: 'authentication'},
        ],
      });
    }

    groups.push({
      tab: SettingsTab.Integrations,
      tabKey: 'integrations',
      items: [
        {section: SettingsSection.Email,   icon: 'pi-envelope', labelKey: 'email'},
        {section: SettingsSection.Opds,    icon: 'pi-globe',    labelKey: 'opds'},
        {section: SettingsSection.Devices, icon: 'pi-mobile',   labelKey: 'devices'},
      ],
    });

    if (p.admin || p.canManageGlobalPreferences || p.canAccessTaskManager || p.canAccessLibraryStats) {
      groups.push({
        tab: SettingsTab.System,
        tabKey: 'system',
        items: [
          ...(p.admin || p.canManageGlobalPreferences ? [{section: SettingsSection.General,      icon: 'pi-cog',        labelKey: 'general'}]                                             : []),
          ...(p.admin || p.canAccessTaskManager       ? [{section: SettingsSection.Tasks,        icon: 'pi-list-check', labelKey: 'tasks'}]                                               : []),
          ...(p.admin                                 ? [{section: SettingsSection.AuditLog,     icon: 'pi-history',    labelKey: 'auditLog'}]                                            : []),
          ...(p.admin || p.canAccessLibraryStats      ? [{section: SettingsSection.LibraryStats, icon: 'pi-chart-line', labelKey: 'libraryStats'}]                                      : []),
        ],
      });
    }

    return groups;
  }
}
