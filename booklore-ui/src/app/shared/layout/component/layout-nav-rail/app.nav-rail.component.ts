import {
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import {RouterLink, RouterLinkActive} from '@angular/router';
import {NgClass, NgStyle} from '@angular/common';
import {Subject} from 'rxjs';
import {takeUntil} from 'rxjs/operators';
import {MenuItem} from 'primeng/api';
import {Menu} from 'primeng/menu';
import {Popover} from 'primeng/popover';
import {StyleClass} from 'primeng/styleclass';
import {TooltipModule} from 'primeng/tooltip';
import {TranslocoDirective, TranslocoService} from '@jsverse/transloco';

import {LayoutService} from '../layout-main/service/app.layout.service';
import {AuthService} from '../../../service/auth.service';
import {UserService} from '../../../../features/settings/user-management/user.service';
import {BookService} from '../../../../features/book/service/book.service';
import {LibraryService} from '../../../../features/book/service/library.service';
import {ShelfService} from '../../../../features/book/service/shelf.service';
import {MagicShelfService} from '../../../../features/magic-shelf/service/magic-shelf.service';
import {NotificationEventService} from '../../../websocket/notification-event.service';
import {MetadataProgressService} from '../../../service/metadata-progress.service';
import {BookdropFileService} from '../../../../features/bookdrop/service/bookdrop-file.service';
import {DialogLauncherService} from '../../../services/dialog-launcher.service';
import {BookSearcherComponent} from '../../../../features/book/components/book-searcher/book-searcher.component';
import {ThemeConfiguratorComponent} from '../theme-configurator/theme-configurator.component';
import {UnifiedNotificationBoxComponent} from '../../../components/unified-notification-popover/unified-notification-popover-component';
import {MetadataBatchProgressNotification} from '../../../model/metadata-batch-progress.model';
import {Severity, LogNotification} from '../../../websocket/model/log-notification.model';
import {AVAILABLE_LANGS, LANG_LABELS} from '../../../../core/config/transloco-loader';
import {LANG_STORAGE_KEY} from '../../../../core/config/language-initializer';

@Component({
  selector: 'app-nav-rail',
  standalone: true,
  templateUrl: './app.nav-rail.component.html',
  styleUrl: './app.nav-rail.component.scss',
  imports: [
    RouterLink,
    RouterLinkActive,
    NgClass,
    NgStyle,
    Menu,
    Popover,
    StyleClass,
    TooltipModule,
    BookSearcherComponent,
    ThemeConfiguratorComponent,
    UnifiedNotificationBoxComponent,
    TranslocoDirective,
  ],
})
export class AppNavRailComponent implements OnDestroy {
  protected readonly layoutService = inject(LayoutService);
  protected readonly userService = inject(UserService);
  protected readonly user = this.userService.currentUser;
  protected readonly bookService = inject(BookService);
  protected readonly libraryService = inject(LibraryService);
  protected readonly shelfService = inject(ShelfService);
  protected readonly magicShelfService = inject(MagicShelfService);

  protected readonly collapsed = this.layoutService.railCollapsed;

  @ViewChild('statsMenu') statsMenu: Menu | undefined;

  statsMenuItems: MenuItem[] = [];
  langMenuItems: MenuItem[] = [];
  activeLangValue = '';

  progressHighlight = false;
  completedTaskCount = 0;
  showPulse = false;
  hasPendingBookdropFiles = false;

  // ── Accordion state ───────────────────────────────────────────────────────
  librariesExpanded = signal(false);
  shelvesExpanded = signal(false);

  readonly libraries = computed(() => this.libraryService.libraries());
  readonly shelves = computed(() => this.shelfService.shelves());
  readonly magicShelves = computed(() => this.magicShelfService.shelves());
  readonly totalBookCount = computed(() => this.bookService.books().length);

  private latestTasks: Record<string, MetadataBatchProgressNotification> = {};
  private latestHasPendingFiles = false;
  private latestNotificationSeverity?: Severity;
  private eventTimer: number | undefined;
  private readonly destroy$ = new Subject<void>();

  private readonly translocoService = inject(TranslocoService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationEventService);
  private readonly metadataProgressService = inject(MetadataProgressService);
  private readonly bookdropFileService = inject(BookdropFileService);
  private readonly dialogLauncher = inject(DialogLauncherService);

  constructor() {
    this.activeLangValue = this.translocoService.getActiveLang();
    this.buildLangMenu();

    this.metadataProgressService.progressUpdates$
      .pipe(takeUntil(this.destroy$))
      .subscribe(p => { this.progressHighlight = p.status === 'IN_PROGRESS'; });

    this.notificationService.latestNotification$
      .pipe(takeUntil(this.destroy$))
      .subscribe((n: LogNotification) => {
        this.latestNotificationSeverity = n.severity;
        this.triggerPulse();
      });

    this.metadataProgressService.activeTasks$
      .pipe(takeUntil(this.destroy$))
      .subscribe(tasks => { this.latestTasks = tasks; this.updateTaskCount(); });

    this.bookdropFileService.hasPendingFiles$
      .pipe(takeUntil(this.destroy$))
      .subscribe(hasPending => {
        this.latestHasPendingFiles = hasPending;
        this.hasPendingBookdropFiles = hasPending;
        this.updateTaskCount();
      });

    effect(() => {
      this.user();
      this.buildStatsMenu();
    });

    this.translocoService.langChanges$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.buildStatsMenu();
        this.buildLangMenu();
      });
  }

  ngOnDestroy(): void {
    clearTimeout(this.eventTimer);
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleRail(): void { this.layoutService.toggleRail(); }
  openUserProfileDialog(): void { this.dialogLauncher.openUserProfileDialog(); }
  logout(): void { this.authService.logout(); }
  openSettings(): void { this.layoutService.openSettings(); }
  openLibraryCreateDialog(event: Event): void {
    event.stopPropagation();
    this.dialogLauncher.openLibraryCreateDialog();
  }
  openShelfCreateDialog(event: Event): void {
    event.stopPropagation();
    this.dialogLauncher.openShelfCreateDialog();
  }
  openMagicShelfCreateDialog(event: Event): void {
    event.stopPropagation();
    this.dialogLauncher.openMagicShelfCreateDialog();
  }

  switchLanguage(lang: string): void {
    if (lang === this.activeLangValue) return;
    this.translocoService.load(lang).subscribe(() => {
      this.translocoService.setActiveLang(lang);
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      this.activeLangValue = lang;
      this.buildLangMenu();
    });
  }

  handleStatsClick(event: Event): void {
    if (this.statsMenuItems.length === 1) {
      this.statsMenuItems[0].command?.({originalEvent: event, item: this.statsMenuItems[0]});
    } else {
      this.statsMenu?.toggle(event);
    }
  }

  get hasStatsAccess(): boolean { return this.statsMenuItems.length > 0; }

  get shouldShowNotificationBadge(): boolean {
    return (this.completedTaskCount > 0 || this.hasPendingBookdropFiles) &&
      !this.progressHighlight && !this.showPulse;
  }

  get notificationIconClass(): string {
    if (this.progressHighlight) return 'pi-spinner spin';
    if (this.iconPulsating) return 'pi-wave-pulse';
    if (this.completedTaskCount > 0 || this.hasPendingBookdropFiles) return 'pi-bell';
    return 'pi-wave-pulse';
  }

  get notificationIconColor(): string {
    if (this.progressHighlight) return 'gold';
    if (this.showPulse) {
      switch (this.latestNotificationSeverity) {
        case Severity.ERROR: return 'crimson';
        case Severity.INFO: return 'aqua';
        case Severity.WARN: return 'orange';
        default: return 'orange';
      }
    }
    if (this.completedTaskCount > 0 || this.hasPendingBookdropFiles) return 'limegreen';
    return 'inherit';
  }

  get iconPulsating(): boolean { return !this.progressHighlight && this.showPulse; }

  private buildStatsMenu(): void {
    const u = this.user();
    this.statsMenuItems = [];
    if (u?.permissions?.canAccessLibraryStats || u?.permissions?.admin) {
      this.statsMenuItems.push({
        label: this.translocoService.translate('layout.topbar.libraryStats'),
        icon: 'pi pi-chart-line',
        routerLink: '/library-stats',
      });
    }
    if (u?.permissions?.canAccessUserStats || u?.permissions?.admin) {
      this.statsMenuItems.push({
        label: this.translocoService.translate('layout.topbar.readingStats'),
        icon: 'pi pi-users',
        routerLink: '/reading-stats',
      });
    }
  }

  private buildLangMenu(): void {
    this.langMenuItems = AVAILABLE_LANGS.map(lang => ({
      label: LANG_LABELS[lang] || lang,
      icon: lang === this.activeLangValue ? 'pi pi-check' : undefined,
      command: () => this.switchLanguage(lang),
    }));
  }

  private triggerPulse(): void {
    this.showPulse = true;
    clearTimeout(this.eventTimer);
    this.eventTimer = setTimeout(() => { this.showPulse = false; }, 4000) as unknown as number;
  }

  private updateTaskCount(): void {
    this.completedTaskCount = Object.keys(this.latestTasks).length + (this.latestHasPendingFiles ? 1 : 0);
  }
}
