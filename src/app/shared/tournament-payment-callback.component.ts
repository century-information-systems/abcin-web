import {Component, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {TournamentV2Endpoint} from '../api/endpoints/tournament-v2.endpoint';

@Component({selector: 'app-tournament-payment-callback', standalone: true, imports: [RouterLink], template: `
  <main class="callback"><h1>Checking tournament payment</h1>
    <p role="status">{{ status() }}</p><a routerLink="/tournaments">Back to tournaments</a>
  </main>`, styles: [`.callback{max-width:40rem;margin:8rem auto;padding:2rem;background:white;border:1px solid #d7dde5;border-radius:.6rem;color:#17233b}.callback h1{margin-top:0}.callback a{color:#137d40;font-weight:700}`]})
export class TournamentPaymentCallbackComponent implements OnInit {
  private readonly api = inject(TournamentV2Endpoint);
  private readonly route = inject(ActivatedRoute);
  protected readonly status = signal('Contacting Paystack to confirm your payment…');
  ngOnInit(): void {
    const id = Number(this.route.snapshot.queryParamMap.get('tournament_payment_id'));
    if (!id) { this.status.set('Payment reference is missing. Contact support if you were charged.'); return; }
    this.api.verify(id).subscribe({next: payment => this.status.set(payment.status === 'completed' ? 'Payment confirmed. Your entry is ready for admin review.' : 'Payment is still pending. Check again shortly.'), error: () => this.status.set('Payment could not be confirmed yet. Check again shortly.')});
  }
}
