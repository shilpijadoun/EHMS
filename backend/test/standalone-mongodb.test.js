import { test } from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import app from "../app.js";
import connectDB from "../config/db.js";
import Room from "../models/Room.js";

test("standalone MongoDB reports transaction requirements for booking", async () => {
  const db = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  const previousUri = process.env.MONGO_URI;
  const uri = `${db.getUri()}?retryWrites=false`;
  let server;
  try {
    process.env.MONGO_URI = uri;
    await assert.rejects(
      connectDB(),
      /EHMS requires MongoDB transactions/,
    );
    await Room.create({
      roomNumber: "ST-1",
      roomType: "Standard",
      floor: 1,
      capacity: 2,
      pricePerNight: 100,
    });
    const room = await Room.findOne({ roomNumber: "ST-1" });
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const checkIn = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const checkOut = new Date(Date.now() + 2 * 86400000)
      .toISOString()
      .slice(0, 10);
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/public/bookings`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: String(room._id),
          checkIn,
          checkOut,
          adults: 1,
          firstName: "Test",
          lastName: "Guest",
          email: "test@example.com",
          phone: "1234567890",
        }),
      },
    );
    const result = await response.json();
    assert.equal(response.status, 503);
    assert.match(result.message, /replica set or mongos/);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await db.stop();
    if (previousUri === undefined) delete process.env.MONGO_URI;
    else process.env.MONGO_URI = previousUri;
  }
});
