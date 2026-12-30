const assert = require("node:assert/strict");
const { test } = require("node:test");
const { review } = require("../out/review.js");
const { prepare } = require("../out/selection.js");
const preview = prepare("explain", "let value = 4;", "rust");

function create(send) {
  const states = [];
  const session = { trusted: true, closed: false };
  const actions = review({
    preview,
    render: (state) => states.push(state),
    trusted: () => session.trusted,
    close: () => {
      session.closed = true;
    },
    send,
  });
  return { ...actions, states, session };
}

test("Batal, status dan data palsu dari panel tidak mengirim kode", async () => {
  let sends = 0;
  const p = create(() => {
    sends++;
  });
  await p.handle("ready");
  await p.handle({ action: "confirm", prompt: "ganti" });
  await p.handle("close");
  await p.handle("confirm");
  assert.equal(p.states[0].phase, "review");
  assert.equal(p.session.closed, true);
  assert.equal(sends, 0);
});

test("Pratinjau tidak berubah dan klik ganda tidak memakai jatah kedua", async () => {
  let calls = 0;
  const p = create(async (value, _, update) => {
    calls++;
    assert.deepEqual(value, preview);
    update("awalan");
    return { answer: "jawaban" };
  });
  await Promise.all([p.handle("confirm"), p.handle("confirm")]);
  await p.handle("ready"); // Restoring a hidden editor must not resend.
  assert.equal(calls, 1);
  assert.equal(p.states.at(-1).phase, "done");
  assert.equal(p.states.at(-1).answer, "jawaban");
  assert.match(p.states.at(-1).message, /Selesai/);
});

test("Perubahan kepercayaan sebelum konfirmasi mencegah pengiriman", async () => {
  let calls = 0;
  const p = create(() => {
    calls++;
  });
  p.session.trusted = false;
  await p.handle("confirm");
  assert.equal(calls, 0);
  assert.equal(p.states.at(-1).phase, "failed");
});

test("Menghentikan atau menutup panel membatalkan permintaan dan membuang hasil terlambat", async () => {
  for (const close of [false, true]) {
    let aborted = false;
    const p = create(
      (_, signal, update) =>
        new Promise((resolve) => {
          signal.addEventListener("abort", () => {
            aborted = true;
            update("terlambat");
            resolve({ answer: "terlambat" });
          });
        }),
    );
    const sending = p.handle("confirm");
    if (close) p.dispose();
    else await p.handle("stop");
    await sending;
    assert.ok(aborted);
    assert.equal(p.states.at(-1).phase, close ? "pending" : "stopped");
    assert.ok(p.states.every((s) => s.answer !== "terlambat"));
  }
});
