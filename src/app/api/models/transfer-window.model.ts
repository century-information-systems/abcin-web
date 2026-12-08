// Mirrors App\Http\Resources\TransferWindowResource on abcin-api.

export interface TransferWindowResource {
  id: number;
  name: string;
  opens_at: string;
  closes_at: string;
  is_open: boolean;
  created_at: string | null;
}

/** GET /transfer-windows/current — for a dashboard banner. */
export interface TransferWindowStatus {
  is_open: boolean;
  current: TransferWindowResource | null;
  next: TransferWindowResource | null;
}

export interface CreateTransferWindowDto {
  name: string;
  opens_at: string;
  closes_at: string;
}
