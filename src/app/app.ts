import {Component} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {LoginLoaderComponent} from './shared/login-loader/login-loader.component';
import {ToastContainer} from './shared/toast-container/toast-container';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainer, LoginLoaderComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
