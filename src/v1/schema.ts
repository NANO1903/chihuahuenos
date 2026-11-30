import { MigrationInterface, QueryRunner } from "typeorm";

export class BackendV11796000000000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE SCHEMA IF NOT EXISTS v1;
      CREATE TABLE v1.accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE, full_name text,
        password_hash text, home_address text, phone_number text, picture_id uuid,
        deleted_at timestamptz, temporary_until timestamptz,
        CHECK (email IS NULL OR email = lower(btrim(email)))
      );
      CREATE TABLE v1.sessions (
        token_digest text PRIMARY KEY, account_id uuid NOT NULL REFERENCES v1.accounts,
        expires_at timestamptz NOT NULL, revoked_at timestamptz
      );
      CREATE INDEX ON v1.sessions(account_id);
      CREATE TABLE v1.staff (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid UNIQUE NOT NULL REFERENCES v1.accounts,
        full_name text NOT NULL, contact_email text NOT NULL, role text NOT NULL CHECK(role IN ('Employee','Admin')),
        status text NOT NULL DEFAULT 'pending_activation' CHECK(status IN ('pending_activation','active','removed')),
        revision integer NOT NULL DEFAULT 1
      );
      CREATE TABLE v1.staff_claims (
        staff_id uuid PRIMARY KEY REFERENCES v1.staff, id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
        editor_id uuid NOT NULL REFERENCES v1.accounts, revision integer NOT NULL
      );
      CREATE INDEX ON v1.staff_claims(editor_id);
      CREATE TABLE v1.audit (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid NOT NULL REFERENCES v1.accounts,
        resource_id uuid NOT NULL, action text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE TABLE v1.states (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
        normalized text GENERATED ALWAYS AS (lower(btrim(name))) STORED UNIQUE
      );
      CREATE TABLE v1.routes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), origin_id uuid NOT NULL REFERENCES v1.states,
        destination_id uuid NOT NULL REFERENCES v1.states, UNIQUE(origin_id,destination_id),
        CHECK(origin_id<>destination_id)
      );
      CREATE TABLE v1.trips (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), route_id uuid NOT NULL REFERENCES v1.routes,
        departure_at timestamptz NOT NULL, arrival_at timestamptz NOT NULL,
        departure_zone text NOT NULL, arrival_zone text NOT NULL,
        capacity integer NOT NULL CHECK(capacity>0), base_price numeric(12,2) NOT NULL CHECK(base_price>=0),
        sales_status text NOT NULL DEFAULT 'draft' CHECK(sales_status IN ('draft','open','closed')),
        revision integer NOT NULL DEFAULT 1, first_reserved_at timestamptz,
        CHECK(arrival_at>departure_at)
      );
      CREATE INDEX ON v1.trips(route_id,sales_status,departure_at,id);
      CREATE TABLE v1.seats (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), trip_id uuid NOT NULL REFERENCES v1.trips,
        seat_number integer NOT NULL CHECK(seat_number>0), hold_id uuid, purchased_seat_id uuid,
        UNIQUE(trip_id,seat_number), UNIQUE(trip_id,id), CHECK(num_nonnulls(hold_id,purchased_seat_id)<=1)
      );
      CREATE TABLE v1.carts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buyer_id uuid NOT NULL REFERENCES v1.accounts,
        trip_id uuid NOT NULL REFERENCES v1.trips, passenger_count integer NOT NULL CHECK(passenger_count>0),
        revision integer NOT NULL DEFAULT 1, checked_out boolean NOT NULL DEFAULT false, UNIQUE(trip_id,id)
      );
      CREATE UNIQUE INDEX ON v1.carts(buyer_id,trip_id) WHERE NOT checked_out;
      CREATE TABLE v1.holds (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cart_id uuid NOT NULL, trip_id uuid NOT NULL,
        seat_id uuid NOT NULL, unit_price numeric(12,2) NOT NULL CHECK(unit_price>=0),
        status text NOT NULL DEFAULT 'held' CHECK(status IN ('held','expired','released','purchased')),
        created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL, ended_at timestamptz,
        UNIQUE(trip_id,seat_id,id), FOREIGN KEY(trip_id,seat_id) REFERENCES v1.seats(trip_id,id),
        FOREIGN KEY(trip_id,cart_id) REFERENCES v1.carts(trip_id,id),
        CHECK(expires_at=created_at+interval '10 minutes')
      );
      CREATE INDEX ON v1.holds(cart_id,expires_at);
      CREATE TABLE v1.purchases (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cart_id uuid UNIQUE NOT NULL,
        buyer_id uuid NOT NULL REFERENCES v1.accounts, trip_id uuid NOT NULL,
        purchased_at timestamptz NOT NULL, UNIQUE(trip_id,id),
        FOREIGN KEY(trip_id,cart_id) REFERENCES v1.carts(trip_id,id)
      );
      CREATE INDEX ON v1.purchases(buyer_id,id);
      CREATE TABLE v1.purchased_seats (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), purchase_id uuid NOT NULL, trip_id uuid NOT NULL,
        seat_id uuid NOT NULL, hold_id uuid UNIQUE NOT NULL, unit_price numeric(12,2) NOT NULL,
        cancelled_at timestamptz, UNIQUE(trip_id,seat_id,id),
        FOREIGN KEY(trip_id,purchase_id) REFERENCES v1.purchases(trip_id,id),
        FOREIGN KEY(trip_id,seat_id,hold_id) REFERENCES v1.holds(trip_id,seat_id,id)
      );
      ALTER TABLE v1.seats ADD FOREIGN KEY(trip_id,id,hold_id) REFERENCES v1.holds(trip_id,seat_id,id);
      ALTER TABLE v1.seats ADD FOREIGN KEY(trip_id,id,purchased_seat_id) REFERENCES v1.purchased_seats(trip_id,seat_id,id);
      CREATE TABLE v1.tickets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), item_id uuid UNIQUE NOT NULL REFERENCES v1.purchased_seats,
        passenger_name text NOT NULL CHECK(char_length(passenger_name) BETWEEN 1 AND 200),
        issued_at timestamptz NOT NULL, cancelled_at timestamptz
      );
      CREATE TABLE v1.commands (
        namespace text NOT NULL, operation text NOT NULL, key text NOT NULL, fingerprint text NOT NULL,
        result_id uuid NOT NULL, PRIMARY KEY(namespace,operation,key)
      );
      CREATE TABLE v1.files (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES v1.accounts,
        object_key text UNIQUE NOT NULL, mime text NOT NULL, byte_count integer NOT NULL,
        checksum text NOT NULL, version text, stored_at timestamptz,
        delete_after timestamptz, deleted_at timestamptz, cleanup_attempted_at timestamptz
      );
      ALTER TABLE v1.accounts ADD FOREIGN KEY(picture_id) REFERENCES v1.files;
      CREATE INDEX ON v1.files(delete_after) WHERE deleted_at IS NULL;
      CREATE TABLE v1.submissions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), applicant_id uuid NOT NULL REFERENCES v1.accounts,
        file_id uuid UNIQUE NOT NULL REFERENCES v1.files,
        status text NOT NULL DEFAULT 'uploading' CHECK(status IN ('uploading','pending','approved','rejected','failed')),
        submitted_at timestamptz, reviewed_at timestamptz, reviewer_id uuid REFERENCES v1.accounts,
        decision_claim_id uuid, reason text, attempt_expires_at timestamptz NOT NULL DEFAULT clock_timestamp()+interval '1 day'
      );
      CREATE UNIQUE INDEX ON v1.submissions(applicant_id) WHERE status IN ('uploading','pending','approved');
      CREATE INDEX ON v1.submissions(status,submitted_at,id);
      CREATE TABLE v1.review_claims (
        applicant_id uuid PRIMARY KEY REFERENCES v1.accounts, id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
        submission_id uuid UNIQUE NOT NULL REFERENCES v1.submissions,
        reviewer_id uuid NOT NULL REFERENCES v1.accounts
      );
      CREATE INDEX ON v1.review_claims(reviewer_id);
      INSERT INTO v1.states(name) VALUES ('Oaxaca'),('Puebla'),('Chihuahua'),('Nuevo León'),
        ('Baja California Norte'),('Baja California Sur'),('CDMX');
      INSERT INTO v1.routes(origin_id,destination_id)
        SELECT a.id,b.id FROM (VALUES ('Oaxaca','Puebla'),('Chihuahua','Nuevo León'),
          ('Baja California Norte','Baja California Sur'),('Chihuahua','CDMX')) AS pairs(origin,destination)
        JOIN v1.states a ON a.name=pairs.origin JOIN v1.states b ON b.name=pairs.destination;
    `);
  }

  async down() {
    throw new Error(
      "The v1 baseline preserves booking history and has no automatic downgrade",
    );
  }
}

export class BookingIntegrity1796000000100 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`
      CREATE INDEX purchased_seats_by_purchase ON v1.purchased_seats(purchase_id);
      ALTER TABLE v1.holds ADD CONSTRAINT hold_end_matches_status CHECK ((status='held')=(ended_at IS NULL));

      CREATE FUNCTION v1.check_allocation() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        seat v1.seats;
        h v1.holds;
        item v1.purchased_seats;
      BEGIN
        IF TG_TABLE_NAME='seats' THEN
          SELECT * INTO seat FROM v1.seats WHERE id=NEW.id;
          IF NOT FOUND THEN RETURN NULL; END IF;
          IF seat.hold_id IS NOT NULL AND NOT EXISTS (
            SELECT FROM v1.holds WHERE id=seat.hold_id AND status='held'
          ) THEN RAISE check_violation USING MESSAGE='Seat hold disagrees with allocation'; END IF;
          IF seat.purchased_seat_id IS NOT NULL AND NOT EXISTS (
            SELECT FROM v1.purchased_seats WHERE id=seat.purchased_seat_id AND cancelled_at IS NULL
          ) THEN RAISE check_violation USING MESSAGE='Purchased seat disagrees with allocation'; END IF;
          IF TG_OP='UPDATE' THEN
            IF OLD.hold_id IS DISTINCT FROM seat.hold_id AND OLD.hold_id IS NOT NULL AND EXISTS (
              SELECT FROM v1.holds WHERE id=OLD.hold_id AND status='held'
            ) THEN RAISE check_violation USING MESSAGE='Active hold lost its allocation'; END IF;
            IF OLD.purchased_seat_id IS DISTINCT FROM seat.purchased_seat_id AND OLD.purchased_seat_id IS NOT NULL AND EXISTS (
              SELECT FROM v1.purchased_seats WHERE id=OLD.purchased_seat_id AND cancelled_at IS NULL
            ) THEN RAISE check_violation USING MESSAGE='Active purchase lost its allocation'; END IF;
          END IF;
        ELSIF TG_TABLE_NAME='holds' THEN
          SELECT * INTO h FROM v1.holds WHERE id=NEW.id;
          IF FOUND AND (h.status='held')<>EXISTS(SELECT FROM v1.seats WHERE id=h.seat_id AND hold_id=h.id) THEN
            RAISE check_violation USING MESSAGE='Hold must agree with seat allocation';
          END IF;
        ELSE
          SELECT * INTO item FROM v1.purchased_seats WHERE id=NEW.id;
          IF FOUND AND (item.cancelled_at IS NULL)<>EXISTS(
            SELECT FROM v1.seats WHERE id=item.seat_id AND purchased_seat_id=item.id
          ) THEN RAISE check_violation USING MESSAGE='Purchase must agree with seat allocation'; END IF;
        END IF;
        RETURN NULL;
      END $$;

      CREATE CONSTRAINT TRIGGER seats_match_allocation AFTER INSERT OR UPDATE ON v1.seats
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION v1.check_allocation();
      CREATE CONSTRAINT TRIGGER holds_match_allocation AFTER INSERT OR UPDATE ON v1.holds
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION v1.check_allocation();
      CREATE CONSTRAINT TRIGGER purchased_seats_match_allocation AFTER INSERT OR UPDATE ON v1.purchased_seats
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION v1.check_allocation();

      CREATE FUNCTION v1.check_ticket_issuance() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        purchase uuid;
        named integer;
        unnamed integer;
      BEGIN
        IF TG_TABLE_NAME='tickets' THEN
          SELECT purchase_id INTO purchase FROM v1.purchased_seats WHERE id=NEW.item_id;
        ELSE
          purchase=NEW.purchase_id;
        END IF;
        SELECT count(t.id),count(*)-count(t.id) INTO named,unnamed
          FROM v1.purchased_seats i LEFT JOIN v1.tickets t ON t.item_id=i.id
          WHERE i.purchase_id=purchase AND i.cancelled_at IS NULL;
        IF (named>0 AND unnamed>0) OR EXISTS(
          SELECT FROM v1.purchased_seats i JOIN v1.tickets t ON t.item_id=i.id
            WHERE i.purchase_id=purchase AND i.cancelled_at IS DISTINCT FROM t.cancelled_at
        ) THEN RAISE check_violation USING MESSAGE='Ticket issuance or cancellation is incomplete'; END IF;
        RETURN NULL;
      END $$;

      CREATE CONSTRAINT TRIGGER tickets_are_issued_together AFTER INSERT OR UPDATE ON v1.tickets
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION v1.check_ticket_issuance();
      CREATE CONSTRAINT TRIGGER tickets_follow_seats AFTER INSERT OR UPDATE ON v1.purchased_seats
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION v1.check_ticket_issuance();
    `);
  }

  async down(db: QueryRunner) {
    await db.query(`
      DROP TRIGGER tickets_follow_seats ON v1.purchased_seats;
      DROP TRIGGER tickets_are_issued_together ON v1.tickets;
      DROP FUNCTION v1.check_ticket_issuance();
      DROP TRIGGER purchased_seats_match_allocation ON v1.purchased_seats;
      DROP TRIGGER holds_match_allocation ON v1.holds;
      DROP TRIGGER seats_match_allocation ON v1.seats;
      DROP FUNCTION v1.check_allocation();
      ALTER TABLE v1.holds DROP CONSTRAINT hold_end_matches_status;
      DROP INDEX v1.purchased_seats_by_purchase;
    `);
  }
}
