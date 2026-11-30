import { NestFactory } from "@nestjs/core";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { AppModule } from "../app.module";
import { StaffService } from "../staff/staff.service";
import { email, password, string } from "./core";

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
    await app.get(StaffService).bootstrapFirstAdmin(login, name, supplied);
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
