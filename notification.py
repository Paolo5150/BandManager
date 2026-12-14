import os, json, tkinter as tk
from tkinter import messagebox
import requests
from pywebpush import webpush, WebPushException
from dotenv import load_dotenv

load_dotenv(".env")
URL = os.environ["SUPABASE_URL"]
KEY = os.environ["SUPABASE_SECRET_KEY"]
VAPID_PRIVATE_KEY = os.environ["VAPID_PRIVATE_KEY"]
BAND_ID = "653071b9-c94d-4bb2-a797-7e3219cacc89"
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}"}


def get(table, params):
    r = requests.get(f"{URL}/rest/v1/{table}", params=params, headers=H, timeout=15)
    r.raise_for_status()
    return r.json()


members = get("memberships", {
    "select": "id,display_name", "band_id": f"eq.{BAND_ID}",
    "confirmed": "eq.true", "order": "display_name.asc",
})
subs = get("push_subscriptions", {
    "select": "id,subscription,membership_id",
    "band_id": f"eq.{BAND_ID}", "enabled": "eq.true",
})
subs_by_member = {}
for s in subs:
    subs_by_member.setdefault(s["membership_id"], []).append(s)
names = {m["id"]: m.get("display_name") or "Unnamed" for m in members}

# ---------- UI ----------
root = tk.Tk()
root.title("Send notification")
root.geometry("520x700")

tk.Label(root, text="Members", font=("Segoe UI", 10, "bold")).pack(anchor="w", padx=10, pady=(10, 0))
box = tk.Frame(root)
box.pack(fill="x", padx=10)

checks = {}
for m in members:
    n = len(subs_by_member.get(m["id"], []))
    label = f'{names[m["id"]]}  ({n} device{"s" if n != 1 else ""})' if n else f'{names[m["id"]]}  (push not enabled)'
    var = tk.BooleanVar(value=False)
    tk.Checkbutton(box, text=label, variable=var, anchor="w",
                   state="normal" if n else "disabled").pack(fill="x")
    checks[m["id"]] = var


def set_all(value):
    for mid, var in checks.items():
        if subs_by_member.get(mid):
            var.set(value)


row = tk.Frame(root)
row.pack(anchor="w", padx=10, pady=4)
tk.Button(row, text="Select all", command=lambda: set_all(True)).pack(side="left")
tk.Button(row, text="Select none", command=lambda: set_all(False)).pack(side="left", padx=6)

tk.Label(root, text="Title").pack(anchor="w", padx=10, pady=(8, 0))
title_var = tk.StringVar()
tk.Entry(root, textvariable=title_var).pack(fill="x", padx=10)

tk.Label(root, text="Message").pack(anchor="w", padx=10, pady=(8, 0))
msg = tk.Text(root, height=5, wrap="word")
msg.pack(fill="x", padx=10)

tk.Label(root, text="Opens page (path)").pack(anchor="w", padx=10, pady=(8, 0))
url_var = tk.StringVar(value="/")
tk.Entry(root, textvariable=url_var).pack(fill="x", padx=10)

log = tk.Text(root, height=10, state="disabled")


def say(text):
    log.config(state="normal")
    log.insert("end", text + "\n")
    log.see("end")
    log.config(state="disabled")
    root.update_idletasks()


def send():
    title = title_var.get().strip()
    body = msg.get("1.0", "end").strip()
    link = url_var.get().strip() or "/"
    chosen = [mid for mid, var in checks.items() if var.get()]

    if not title or not body:
        return messagebox.showwarning("Missing", "Enter a title and a message.")
    if not chosen:
        return messagebox.showwarning("Missing", "Select at least one member.")
    if not link.startswith("/") or link.startswith("//"):
        return messagebox.showwarning("Link", "The link must start with a single /")

    targets = [s for mid in chosen for s in subs_by_member[mid]]
    if not messagebox.askyesno("Send", f"Send to {len(chosen)} member(s), {len(targets)} device(s)?"):
        return

    payload = json.dumps({"title": title[:120], "body": body[:500], "url": link})
    sent = 0
    for s in targets:
        who = names.get(s["membership_id"], "?")
        try:
            resp = webpush(
                subscription_info=s["subscription"],
                data=payload,
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims={"sub": "mailto:your-real-email@yourdomain.com"},
                ttl=86400,
            )
            say(f"Sent: {who} (HTTP {resp.status_code})")
            sent += 1
            say(f"Sent: {who}")
        except WebPushException as e:
            status = e.response.status_code if e.response is not None else None
            if status in (404, 410):  # dead subscription
                requests.delete(f"{URL}/rest/v1/push_subscriptions",
                                params={"id": f"eq.{s['id']}"}, headers=H)
                say(f"Removed dead subscription: {who}")
            else:
                say(f"Failed ({status}): {who}")
    say(f"Done: {sent}/{len(targets)} sent")


tk.Button(root, text="Send", command=send, height=2).pack(fill="x", padx=10, pady=10)
log.pack(fill="both", expand=True, padx=10, pady=(0, 10))
root.mainloop()