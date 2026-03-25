import {Component, inject, OnDestroy, OnInit} from '@angular/core';
import {Location} from '@angular/common';
import {Tab, TabList, Tabs} from 'primeng/tabs';
import {User, UserService} from './user-management/user.service';
import {GlobalPreferencesComponent} from './global-preferences/global-preferences.component';
import {ActivatedRoute, Router} from '@angular/router';
import {Subscription} from 'rxjs';
import {UserManagementComponent} from './user-management/user-management.component';
import {AuthenticationSettingsComponent} from '../../core/security/oauth2-management/authentication-settings.component';
import {ViewPreferencesParentComponent} from './view-preferences-parent/view-preferences-parent.component';
import {ReaderPreferences} from './reader-preferences/reader-preferences.component';
import {FileNamingPatternComponent} from './file-naming-pattern/file-naming-pattern.component';
import {TaskManagementComponent} from './task-management/task-management.component';
import {AuditLogsComponent} from './audit-logs/audit-logs.component';
import {OpdsSettings} from './opds-settings/opds-settings';
import {MetadataSettingsComponent} from './metadata-settings/metadata-settings-component';
import {DeviceSettingsComponent} from './device-settings/device-settings-component';
import {LibraryMetadataSettingsComponent} from './library-metadata-settings/library-metadata-settings.component';
import {PageTitleService} from '../../shared/service/page-title.service';
import {EmailV2Component} from './email-v2/email-v2.component';
import {TranslocoDirective} from '@jsverse/transloco';
import {AppearanceSettingsComponent} from './appearance-settings/appearance-settings.component';

export enum SettingsTab {
  Reading      = 'reading',
  Metadata     = 'metadata',
  UsersAccess  = 'users-access',
  Integrations = 'integrations',
  System       = 'system',
}

export enum SettingsSection {
  // Reading
  Display          = 'display',
  ReaderPrefs      = 'reader-preferences',
  Appearance       = 'appearance',
  ReadingStats     = 'reading-stats',
  // Metadata
  Providers        = 'providers',
  LibraryOverrides = 'library-overrides',
  FileNaming       = 'file-naming',
  MetadataManager  = 'metadata-manager',
  // Users & Access
  Users            = 'users',
  Authentication   = 'authentication',
  // Integrations
  Email            = 'email',
  Opds             = 'opds',
  Devices          = 'devices',
  // System
  General          = 'general',
  Tasks            = 'tasks',
  AuditLog         = 'audit-log',
  LibraryStats     = 'library-stats',
}

export interface SidebarNavItem {
  section: SettingsSection;
  icon: string;
  labelKey: string;
  /** If set, clicking this item navigates to the route instead of showing section content. */
  navRoute?: string;
}

export interface SettingsGroup {
  tab: SettingsTab;
  tabKey: string;
  items: SidebarNavItem[];
}

const TAB_DEFAULT_SECTION: Record<SettingsTab, SettingsSection> = {
  [SettingsTab.Reading]:      SettingsSection.Display,
  [SettingsTab.Metadata]:     SettingsSection.Providers,
  [SettingsTab.UsersAccess]:  SettingsSection.Users,
  [SettingsTab.Integrations]: SettingsSection.Email,
  [SettingsTab.System]:       SettingsSection.General,
};

@Component({
  selector: 'app-settings',
  imports: [
    Tabs,
    TabList,
    Tab,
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
    TranslocoDirective,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit, OnDestroy {

  protected userService = inject(UserService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private pageTitle = inject(PageTitleService);

  private routeSub!: Subscription;

  SettingsTab = SettingsTab;
  SettingsSection = SettingsSection;

  private validTabs = Object.values(SettingsTab);
  private validSections = Object.values(SettingsSection);

  private _activeTab: SettingsTab = SettingsTab.Reading;
  private _activeSection: SettingsSection = SettingsSection.Display;

  get activeTab(): SettingsTab { return this._activeTab; }
  get activeSection(): SettingsSection { return this._activeSection; }

  set activeTab(value: SettingsTab) {
    this._activeTab = value;
    this._activeSection = TAB_DEFAULT_SECTION[value];
    this.syncRouteParams();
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
        ...(p.admin || p.canAccessUserStats
          ? [{section: SettingsSection.ReadingStats, icon: 'pi-chart-bar', labelKey: 'readingStats', navRoute: '/reading-stats'}]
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
          ...(p.admin || p.canManageLibrary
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

    if (p.admin || p.canManageGlobalPreferences || p.canAccessTaskManager) {
      groups.push({
        tab: SettingsTab.System,
        tabKey: 'system',
        items: [
          ...(p.admin || p.canManageGlobalPreferences ? [{section: SettingsSection.General,  icon: 'pi-cog',        labelKey: 'general'}]    : []),
          ...(p.admin || p.canAccessTaskManager       ? [{section: SettingsSection.Tasks,    icon: 'pi-list-check', labelKey: 'tasks'}]      : []),
          ...(p.admin                                 ? [{section: SettingsSection.AuditLog, icon: 'pi-history',    labelKey: 'auditLog'}]   : []),
          ...(p.admin || p.canAccessLibraryStats      ? [{section: SettingsSection.LibraryStats, icon: 'pi-chart-line', labelKey: 'libraryStats', navRoute: '/library-stats'}] : []),
        ],
      });
    }

    return groups;
  }

  activateSection(tab: SettingsTab, item: SidebarNavItem): void {
    if (item.navRoute) {
      this.router.navigate([item.navRoute]);
    } else {
      this._activeTab = tab;
      this._activeSection = item.section;
      this.syncRouteParams();
    }
  }

  closeSettings(): void {
    this.location.back();
  }

  private syncRouteParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {tab: this._activeTab, section: this._activeSection},
      queryParamsHandling: 'merge',
    });
  }

  sidebarItems(currentUser: User): SidebarNavItem[] {
    const p = currentUser.permissions;
    switch (this._activeTab) {
      case SettingsTab.Reading:
        return [
          {section: SettingsSection.Display,      icon: 'pi-desktop',   labelKey: 'display'},
          {section: SettingsSection.ReaderPrefs,  icon: 'pi-book',      labelKey: 'readerPreferences'},
          {section: SettingsSection.Appearance,   icon: 'pi-palette',   labelKey: 'appearance'},
          ...(p.admin || p.canAccessUserStats
            ? [{section: SettingsSection.ReadingStats, icon: 'pi-chart-bar', labelKey: 'readingStats', navRoute: '/reading-stats'}]
            : []),
        ];
      case SettingsTab.Metadata:
        return [
          {section: SettingsSection.Providers,        icon: 'pi-sliders-h', labelKey: 'providers'},
          {section: SettingsSection.LibraryOverrides, icon: 'pi-database',  labelKey: 'libraryOverrides'},
          {section: SettingsSection.FileNaming,       icon: 'pi-sitemap',   labelKey: 'fileNaming'},
          ...(p.admin || p.canManageLibrary
            ? [{section: SettingsSection.MetadataManager, icon: 'pi-sparkles', labelKey: 'metadataManager', navRoute: '/metadata-manager'}]
            : []),
        ];
      case SettingsTab.UsersAccess:
        return [
          {section: SettingsSection.Users,          icon: 'pi-users', labelKey: 'users'},
          {section: SettingsSection.Authentication, icon: 'pi-lock',  labelKey: 'authentication'},
        ];
      case SettingsTab.Integrations:
        return [
          {section: SettingsSection.Email,   icon: 'pi-envelope', labelKey: 'email'},
          {section: SettingsSection.Opds,    icon: 'pi-globe',    labelKey: 'opds'},
          {section: SettingsSection.Devices, icon: 'pi-mobile',   labelKey: 'devices'},
        ];
      case SettingsTab.System:
        return [
          ...(p.admin || p.canManageGlobalPreferences
            ? [{section: SettingsSection.General,  icon: 'pi-cog',        labelKey: 'general'}]           : []),
          ...(p.admin || p.canAccessTaskManager
            ? [{section: SettingsSection.Tasks,    icon: 'pi-list-check', labelKey: 'tasks'}]             : []),
          ...(p.admin
            ? [{section: SettingsSection.AuditLog, icon: 'pi-history',    labelKey: 'auditLog'}]          : []),
          ...(p.admin || p.canAccessLibraryStats
            ? [{section: SettingsSection.LibraryStats, icon: 'pi-chart-line', labelKey: 'libraryStats', navRoute: '/library-stats'}] : []),
        ];
      default:
        return [];
    }
  }

  ngOnInit(): void {
    this.pageTitle.setPageTitle('Settings');

    this.routeSub = this.route.queryParams.subscribe(params => {
      const tabParam     = params['tab'];
      const sectionParam = params['section'];

      const validTab = this.validTabs.includes(tabParam)
        ? tabParam as SettingsTab
        : SettingsTab.Reading;

      const validSection = this.validSections.includes(sectionParam)
        ? sectionParam as SettingsSection
        : TAB_DEFAULT_SECTION[validTab];

      this._activeTab     = validTab;
      this._activeSection = validSection;

      if (!this.validTabs.includes(tabParam) || !this.validSections.includes(sectionParam)) {
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: {tab: this._activeTab, section: this._activeSection},
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
  }
}
