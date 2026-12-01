export type Role = "Client" | "Employee" | "Admin";
export type IdentityStatus =
  | "unsubmitted"
  | "uploading"
  | "pending"
  | "in_revision"
  | "approved"
  | "rejected"
  | "failed";
export type Sale = "draft" | "open" | "closed";
export type PurchaseStatus =
  | "passenger_details_required"
  | "tickets_issued"
  | "departed_unissued"
  | "cancelled";
export type Account = {
  id: string;
  fullName: string;
  email: string;
  roles: Role[];
  identityStatus: IdentityStatus;
  homeAddress: string | null;
  phoneNumber: string | null;
  pictureId: string | null;
  passwordChangeRequired: boolean;
};
export type State = { id: string; name: string };
export type Route = { id: string; origin: State; destination: State };
export type Trip = {
  id: string;
  route: Route;
  departureAt: string;
  arrivalAt: string;
  departureTimeZone: string;
  arrivalTimeZone: string;
  capacity: number;
  basePrice: string;
  currency: string;
};
export type StaffTrip = Trip & {
  salesStatus: Sale;
  revision: number;
  firstReservedAt: string | null;
  seats?: Seat[];
};
export type Seat = {
  id: string;
  seatNumber: number;
  status: "available" | "held" | "purchased";
};
export type Hold = {
  id: string;
  seatId: string;
  seatNumber: number;
  unitPrice: string;
  currency: string;
  status: string;
  expiresAt: string;
};
export type Cart = {
  id: string;
  trip: Trip;
  tripSalesStatus: Sale;
  passengerCount: number;
  revision: number;
  liveHolds: Hold[];
  totalAmount: string;
  currency: string;
};
export type Ticket = {
  id: string;
  purchasedSeatId: string;
  passengerFullName: string;
  seatNumber: number;
  trip: Trip;
  issuedAt: string;
  status: "valid" | "cancelled";
  qrPayload: string;
};
export type PurchasedSeat = {
  id: string;
  seatId: string;
  seatNumber: number;
  unitPrice: string;
  cancelledAt: string | null;
  ticket: Ticket | null;
};
export type Purchase = {
  id: string;
  cartId: string;
  trip: Trip;
  purchasedAt: string;
  totalAmount: string;
  currency: string;
  paymentMode: "no_charge";
  status: PurchaseStatus;
  items: PurchasedSeat[];
};
export type TripHistoryItem = {
  purchaseId: string;
  trip: Trip;
  purchasedAt: string;
  purchaseStatus: PurchaseStatus;
  remainingSeatCount: number;
};
export type Submission = {
  id: string;
  status: IdentityStatus;
  submittedAt: string | null;
  decision: null | {
    result: IdentityStatus;
    reason: string | null;
    reviewedAt: string;
  };
};
export type Review = {
  submissionId: string;
  status: IdentityStatus;
  applicant: { id: string; fullName: string };
  claimId?: string;
  files?: { id: string; contentType: string; size: number }[];
};
export type Staff = {
  id: string;
  fullName: string;
  contactEmail: string;
  role: "Employee" | "Admin";
  status: "pending_activation" | "active" | "removed";
  revision: number;
  editing: boolean;
  claimId?: string | null;
  unfinishedReviewCount: number;
};
export type Data<T> = { data: T; serverNow: string };
export type Page<T> = {
  items: T[];
  nextCursor: string | null;
  serverNow: string;
};
export type Query = Record<string, string | number | undefined>;
export type ApiPath = `/${string}`;
export type ApiErrorBody = {
  error: {
    code: string;
    details?: Record<string, unknown>;
    fieldErrors?: Record<string, string[]>;
  };
  serverNow?: string;
};
export function endpoint(path: string, query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== "") params.set(key, String(value));
  return (params.size ? path + "?" + params : path) as ApiPath;
}
export const uuidPattern =
  "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
export const isId = (id: string) =>
  new RegExp("^" + uuidPattern + "$").test(id);
