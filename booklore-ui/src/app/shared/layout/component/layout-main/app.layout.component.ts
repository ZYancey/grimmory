import {Component, OnInit} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {LayoutService} from './service/app.layout.service';
import {ToastModule} from 'primeng/toast';
import {AppNavRailComponent} from '../layout-nav-rail/app.nav-rail.component';
import {SettingsOverlayComponent} from '../settings-overlay/settings-overlay.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    ToastModule,
    AppNavRailComponent,
    SettingsOverlayComponent,
  ],
  templateUrl: './app.layout.component.html',
})
export class AppLayoutComponent implements OnInit {

  constructor(public layoutService: LayoutService) {}

  ngOnInit(): void {
    // Restore sidebar width for any components still using it
    const width = localStorage.getItem('sidebarWidth');
    if (width) {
      document.documentElement.style.setProperty('--sidebar-width', width + 'px');
    }
  }
}
