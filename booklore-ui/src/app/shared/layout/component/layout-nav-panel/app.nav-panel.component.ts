import {Component, computed, effect, inject, signal, ViewChild} from '@angular/core';
import {RouterLink, RouterLinkActive} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {MenuItem} from 'primeng/api';
import {Menu} from 'primeng/menu';
import {TranslocoDirective, TranslocoService} from '@jsverse/transloco';

import {LayoutService} from '../layout-main/service/app.layout.service';
import {LibraryService} from '../../../../features/book/service/library.service';
import {LibraryHealthService} from '../../../../features/book/service/library-health.service';
import {ShelfService} from '../../../../features/book/service/shelf.service';
import {BookService} from '../../../../features/book/service/book.service';
import {MagicShelfService} from '../../../../features/magic-shelf/service/magic-shelf.service';
import {LibraryShelfMenuService} from '../../../../features/book/service/library-shelf-menu.service';
import {DialogLauncherService} from '../../../services/dialog-launcher.service';
import {UserService} from '../../../../features/settings/user-management/user.service';
import {AppMenuitemComponent} from '../layout-menu/app.menuitem.component';
import {SettingsTab, SettingsSection} from '../../../../features/settings/settings.component';

@Component({
  selector: 'app-nav-panel',
  standalone: true,
  templateUrl: './app.nav-panel.component.html',
  styleUrl: './app.nav-panel.component.scss',
  imports: [
    RouterLink,
    RouterLinkActive,
    Menu,
    AppMenuitemComponent,
    TranslocoDirective,
  ],
})
export class AppNavPanelComponent {
  protected readonly layoutService = inject(LayoutService);
  protected readonly activePanelId = this.layoutService.activePanelId;

  private readonly libraryService = inject(LibraryService);
  private readonly libraryHealthService = inject(LibraryHealthService);
  private readonly shelfService = inject(ShelfService);
  private readonly bookService = inject(BookService);
  private readonly magicShelfService = inject(MagicShelfService);
  private readonly libraryShelfMenuService = inject(LibraryShelfMenuService);
  private readonly dialogLauncher = inject(DialogLauncherService);
  private readonly userService = inject(UserService);
  private readonly t = inject(TranslocoService);
  private readonly activeLang = toSignal(this.t.langChanges$, {initialValue: this.t.getActiveLang()});
  private readonly currentUser = this.userService.currentUser;
  protected readonly user = this.currentUser;

  @ViewChild('statsMenu') statsMenu: Menu | undefined;

  statsMenuItems: MenuItem[] = [];

  readonly SettingsTab = SettingsTab;
  readonly SettingsSection = SettingsSection;

  readonly settingsTree = [
    {
      tab: SettingsTab.Reading,
      label: 'Reading',
      icon: 'pi pi-book',
      sections: [
        {section: SettingsSection.Display, label: 'Display'},
        {section: SettingsSection.ReaderPrefs, label: 'Reader Preferences'},
        {section: SettingsSection.Appearance, label: 'Appearance'},
        {section: SettingsSection.ReadingStats, label: 'Reading Stats'},
      ],
    },
    {
      tab: SettingsTab.Metadata,
      label: 'Metadata',
      icon: 'pi pi-tag',
      sections: [
        {section: SettingsSection.Providers, label: 'Providers'},
        {section: SettingsSection.LibraryOverrides, label: 'Library Overrides'},
        {section: SettingsSection.FileNaming, label: 'File Naming'},
        {section: SettingsSection.MetadataManager, label: 'Metadata Manager'},
      ],
    },
    {
      tab: SettingsTab.UsersAccess,
      label: 'Users & Access',
      icon: 'pi pi-users',
      sections: [
        {section: SettingsSection.Users, label: 'Users'},
        {section: SettingsSection.Authentication, label: 'Authentication'},
      ],
    },
    {
      tab: SettingsTab.Integrations,
      label: 'Integrations',
      icon: 'pi pi-link',
      sections: [
        {section: SettingsSection.Email, label: 'Email'},
        {section: SettingsSection.Opds, label: 'OPDS'},
        {section: SettingsSection.Devices, label: 'Devices'},
      ],
    },
    {
      tab: SettingsTab.System,
      label: 'System',
      icon: 'pi pi-server',
      sections: [
        {section: SettingsSection.General, label: 'General'},
        {section: SettingsSection.Tasks, label: 'Tasks'},
        {section: SettingsSection.AuditLog, label: 'Audit Log'},
        {section: SettingsSection.LibraryStats, label: 'Library Stats'},
      ],
    },
  ];

  expandedTabs = signal<Set<string>>(new Set([SettingsTab.Reading]));

  constructor() {
    effect(() => {
      this.user();
      this.buildStatsMenu();
    });
    this.t.langChanges$.subscribe(() => this.buildStatsMenu());
  }

  // ── Book counts ──────────────────────────────────────────────────────────
  private readonly libraryBookCounts = computed(() => {
    const counts = new Map<number, number>();
    for (const book of this.bookService.books()) {
      if (book.libraryId != null) counts.set(book.libraryId, (counts.get(book.libraryId) ?? 0) + 1);
    }
    return counts;
  });

  private readonly shelfBookCounts = computed(() => {
    const currentUserId = this.currentUser()?.id;
    const counts = new Map<number, number>();
    let unshelvedCount = 0;

    for (const book of this.bookService.books()) {
      if (!book.shelves || book.shelves.length === 0) {
        unshelvedCount++;
      } else {
        for (const shelf of book.shelves) {
          if (shelf.id != null) counts.set(shelf.id, (counts.get(shelf.id) ?? 0) + 1);
        }
      }
    }

    for (const shelf of this.shelfService.shelves()) {
      if (shelf.userId !== currentUserId && shelf.id != null) {
        counts.set(shelf.id, shelf.bookCount || 0);
      }
    }

    counts.set(-1, unshelvedCount);
    return counts;
  });

  private readonly magicShelfBookCounts = computed(() => {
    const counts = new Map<number, number>();
    for (const shelf of this.magicShelfService.shelves()) {
      if (shelf.id != null) counts.set(shelf.id, this.magicShelfService.getBookCountValue(shelf.id));
    }
    return counts;
  });

  // ── Panel item lists ─────────────────────────────────────────────────────
  readonly libraryItems = computed<MenuItem[]>(() => {
    this.activeLang();
    const libCounts = this.libraryBookCounts();
    return this.libraryService.libraries().map(library => ({
      menu: this.libraryShelfMenuService.initializeLibraryMenuItems(library),
      label: library.name,
      type: 'Library',
      icon: library.icon || undefined,
      iconType: (library.iconType || undefined) as 'PRIME_NG' | 'CUSTOM_SVG' | undefined,
      routerLink: [`/library/${library.id}/books`],
      bookCount: libCounts.get(library.id ?? 0) ?? 0,
      unhealthy: this.libraryHealthService.isUnhealthy(library.id ?? 0),
    }));
  });

  readonly shelfItems = computed<MenuItem[]>(() => {
    this.activeLang();
    const shelfCounts = this.shelfBookCounts();
    const shelves = [...this.shelfService.shelves()];

    const koboIdx = shelves.findIndex(s => s.name === 'Kobo');
    const kobo = koboIdx !== -1 ? shelves.splice(koboIdx, 1)[0] : null;

    const items: MenuItem[] = [{
      label: this.t.translate('layout.menu.unshelved'),
      type: 'Shelf',
      icon: 'pi pi-inbox',
      iconType: 'PRIME_NG' as 'PRIME_NG' | 'CUSTOM_SVG',
      routerLink: ['/unshelved-books'],
      bookCount: shelfCounts.get(-1) ?? 0,
    }];

    if (kobo) {
      items.push({
        label: kobo.name,
        type: 'Shelf',
        icon: kobo.icon || undefined,
        iconType: (kobo.iconType || undefined) as 'PRIME_NG' | 'CUSTOM_SVG' | undefined,
        routerLink: [`/shelf/${kobo.id}/books`],
        bookCount: shelfCounts.get(kobo.id ?? 0) ?? 0,
      });
    }

    items.push(...shelves.map(shelf => ({
      menu: this.libraryShelfMenuService.initializeShelfMenuItems(shelf),
      label: shelf.name,
      type: 'Shelf',
      icon: shelf.icon || undefined,
      iconType: (shelf.iconType || undefined) as 'PRIME_NG' | 'CUSTOM_SVG' | undefined,
      routerLink: [`/shelf/${shelf.id}/books`],
      bookCount: shelfCounts.get(shelf.id ?? 0) ?? 0,
    })));

    return items;
  });

  readonly magicShelfItems = computed<MenuItem[]>(() => {
    this.activeLang();
    const msCounts = this.magicShelfBookCounts();
    return this.magicShelfService.shelves().map(shelf => ({
      label: shelf.name,
      type: 'magicShelfItem',
      icon: shelf.icon || undefined,
      iconType: (shelf.iconType || undefined) as 'PRIME_NG' | 'CUSTOM_SVG' | undefined,
      menu: this.libraryShelfMenuService.initializeMagicShelfMenuItems(shelf),
      routerLink: [`/magic-shelf/${shelf.id}/books`],
      bookCount: msCounts.get(shelf.id ?? 0) ?? 0,
    }));
  });

  readonly panelTitle = computed<string>(() => {
    switch (this.activePanelId()) {
      case 'libraries': return this.t.translate('layout.menu.libraries');
      case 'shelves':   return this.t.translate('layout.menu.shelves');
      case 'settings':  return this.t.translate('layout.topbar.settings');
      default:          return '';
    }
  });

  get hasStatsAccess(): boolean { return this.statsMenuItems.length > 0; }

  handleStatsClick(event: Event): void {
    if (this.statsMenuItems.length === 1) {
      this.statsMenuItems[0].command?.({originalEvent: event, item: this.statsMenuItems[0]});
    } else {
      this.statsMenu?.toggle(event);
    }
  }

  toggleTab(tab: string): void {
    this.expandedTabs.update(set => {
      const next = new Set(set);
      next.has(tab) ? next.delete(tab) : next.add(tab);
      return next;
    });
  }

  isTabExpanded(tab: string): boolean {
    return this.expandedTabs().has(tab);
  }

  openLibraryCreateDialog(): void { this.dialogLauncher.openLibraryCreateDialog(); }
  closePanel(): void { this.layoutService.closePanel(); }

  private buildStatsMenu(): void {
    const u = this.user();
    this.statsMenuItems = [];
    if (u?.permissions?.canAccessLibraryStats || u?.permissions?.admin) {
      this.statsMenuItems.push({
        label: this.t.translate('layout.topbar.libraryStats'),
        icon: 'pi pi-chart-line',
        routerLink: '/library-stats',
      });
    }
    if (u?.permissions?.canAccessUserStats || u?.permissions?.admin) {
      this.statsMenuItems.push({
        label: this.t.translate('layout.topbar.readingStats'),
        icon: 'pi pi-users',
        routerLink: '/reading-stats',
      });
    }
  }
}
