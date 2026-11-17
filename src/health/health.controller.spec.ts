import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";
import request from "supertest";
import { HealthController } from "./health.controller";

describe("GET /health", () => {
  let app: INestApplication;
  const query = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DataSource, useValue: { query } }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => query.mockReset());
  afterAll(async () => {
    await app.close();
  });

  it("returns 200/up only after querying the database, without authentication", async () => {
    query.mockResolvedValue([{ "?column?": 1 }]);
    await request(app.getHttpServer())
      .get("/health")
      .expect(200)
      .expect({ status: "ok", database: "up" });
    expect(query).toHaveBeenCalledWith("SELECT 1");
  });

  it("returns 503/down without leaking a database error", async () => {
    query.mockRejectedValue(new Error("private connection details"));
    await request(app.getHttpServer())
      .get("/health")
      .expect(503)
      .expect({ status: "error", database: "down" });
  });
});
