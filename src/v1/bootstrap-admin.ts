import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { NestFactory } from "@nestjs/core";
import * as bcrypt from "bcrypt";
import { AppModule } from "../app.module";
import {
  Core,
  audit,
  email,
  found,
  lock,
  one,
  password,
  rows,
  string,
} from "./core";

async function bootstrap() {
  if (!process.stdin.isTTY)
    throw new Error("Run bootstrap-admin in an interactive terminal");
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!hidden) process.stdout.write(chunk);
      callback();
    },
  });
  const terminal = createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  let login: string, name: string, supplied: string;
  try {
    login = email(await terminal.question("Admin email: "));
    name = string(await terminal.question("Admin full name: "));
    process.stdout.write("Admin password: ");
    hidden = true;
    supplied = password(await terminal.question(""));
    process.stdout.write("\nConfirm password: ");
    if ((await terminal.question("")) !== supplied)
      throw new Error("Passwords differ");
    process.stdout.write("\n");
  } finally {
    terminal.close();
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const db = app.get(Core).db;
    const hash = await bcrypt.hash(supplied, 12);
    await db.transaction(async (tx) => {
      await lock(tx, "staff-authority");
      if (
        await one(
          tx,
          "SELECT id FROM v1.staff WHERE role='Admin' AND status='active' LIMIT 1",
        )
      )
        throw new Error("An active admin already exists");
      await lock(tx, "login:" + login);
      if (await one(tx, "SELECT id FROM v1.accounts WHERE email=$1", [login]))
        throw new Error("The login is already in use");
      const a = found(
        await one(
          tx,
          "INSERT INTO v1.accounts(email,full_name,password_hash) VALUES($1,$2,$3) RETURNING id",
          [login, name, hash],
        ),
      );
      const s = found(
        await one(
          tx,
          `INSERT INTO v1.staff(account_id,full_name,contact_email,role,status) VALUES($1,$2,$3,'Admin','active') RETURNING id`,
          [a.id, name, login],
        ),
      );
      await audit(tx, a.id, s.id, "staff.bootstrap");
    });
    console.log("First admin created.");
  } finally {
    await app.close();
  }
}
void bootstrap().catch((error) => {
  console.error(
    error instanceof Error && !("driverError" in error)
      ? error.message
      : "Admin bootstrap failed.",
  );
  process.exitCode = 1;
});
