import {Component, inject} from '@angular/core';
import {DynamicDialogRef} from 'primeng/dynamicdialog';
import {DialogLauncherService} from '../../../../shared/services/dialog-launcher.service';

@Component({
  selector: 'app-shelf-type-picker-dialog',
  standalone: true,
  templateUrl: './shelf-type-picker-dialog.component.html',
  styleUrl: './shelf-type-picker-dialog.component.scss',
})
export class ShelfTypePickerDialogComponent {
  private readonly ref = inject(DynamicDialogRef);
  private readonly dialogLauncher = inject(DialogLauncherService);

  selectShelf(): void {
    this.ref.close();
    setTimeout(() => this.dialogLauncher.openShelfCreateDialog(), 150);
  }

  selectMagicShelf(): void {
    this.ref.close();
    setTimeout(() => this.dialogLauncher.openMagicShelfCreateDialog(), 150);
  }
}
