"""The sample knowledge base: key, title, category, body."""

ARTICLES: list[tuple[str, str, str, str]] = [
    ("double-booking", "Fixing double bookings", "Booking system",
     "Double bookings usually mean a calendar sync has fallen behind.\n\n"
     "1. Open Settings, then Calendar sync, and check the time of the last sync.\n"
     "2. If it is more than 15 minutes old, reconnect the external calendar.\n"
     "3. Move one of the two bookings and tell the guest.\n"
     "4. Check that the room or slot is not listed twice under Resources."),
    ("booking-email", "Booking confirmation emails are not arriving", "Booking system",
     "Check the message log for the booking. If it shows Delivered, ask the guest to look "
     "in junk mail. If it shows Bounced, correct the address and resend. If nothing is "
     "logged, check that the confirmation template is switched on."),
    ("opening-hours", "Changing opening hours and closed days", "Booking system",
     "Go to Settings, then Hours. Weekly hours set the normal pattern. Add holidays and "
     "one-off closures under Exceptions. Existing bookings are not cancelled, so check "
     "the list of affected bookings before you save."),
    ("payment-failed", "Card payments failing at checkout", "Online ordering",
     "1. Look up the order in the payment provider's dashboard and read the decline code.\n"
     "2. Check the provider's status page.\n"
     "3. Confirm the live keys have not expired.\n"
     "4. Place a small test order and refund it."),
    ("menu-update", "Updating products, prices and stock", "Online ordering",
     "Edit a single item under Catalogue. For many items, export the price list, edit it "
     "and import it again. Changes show on the site within five minutes. Hide an item "
     "instead of deleting it if it will come back."),
    ("order-printer", "Orders are not printing", "Online ordering",
     "Check the printer has paper and power and shows as online. Restart it, then send a "
     "test print from Settings, then Printers. Orders placed while it was offline can be "
     "reprinted from the order list."),
    ("portal-login", "Patients cannot sign in to the portal", "Patient portal",
     "Ask the patient to use the Forgot password link. Accounts lock for 30 minutes after "
     "five failed attempts. Check that the email address on the account matches the one "
     "on the patient record."),
    ("portal-reminders", "Appointment reminders: timing and wording", "Patient portal",
     "Reminders are sent two days and two hours before an appointment. Change the timing "
     "under Messaging. Text message reminders need the patient's consent to be recorded."),
    ("wifi-drops", "Wi-Fi keeps dropping", "Network",
     "1. Note where and when it drops.\n"
     "2. Restart the access point nearest to the problem.\n"
     "3. Check for a firmware update.\n"
     "4. If several access points drop at once, check the router and the internet line."),
    ("internet-down", "The whole office has lost internet", "Network",
     "Check the lights on the modem and router. Power them off for one minute, then start "
     "the modem first. Call the provider with the line reference if it stays down, and "
     "switch to the backup connection where there is one."),
    ("vpn", "Connecting to the VPN from home", "Network",
     "Install the VPN client, sign in with your work account and approve the prompt on "
     "your phone. If it stops at Connecting, try another network, since some guest "
     "networks block VPNs."),
    ("shared-printer", "Adding a shared office printer", "Network",
     "Open the printer settings on the computer, choose Add device and pick the printer "
     "by its name. If it is not listed, add it by its IP address, printed on the "
     "printer's status page."),
    ("password-reset", "Resetting a work email password", "Email and accounts",
     "An account administrator can reset it from the admin console. Choose a temporary "
     "password, and the user sets a new one at first sign-in. Update the password on "
     "phones and tablets too."),
    ("new-starter", "Setting up a new starter", "Email and accounts",
     "Send us the name, job title, start date and which shared folders they need. We "
     "create the account and email address, and set up the laptop. Allow three working "
     "days."),
    ("support-plans", "What each support plan includes", "Support plans",
     "Every plan covers faults by email and phone. The Standard plan adds monthly updates "
     "and backup checks. The Plus plan adds a quarterly review and priority response. "
     "Changes to a plan take effect from the next invoice."),
]
