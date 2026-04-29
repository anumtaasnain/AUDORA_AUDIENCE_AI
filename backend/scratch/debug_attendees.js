const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config();

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  const Event = require('../src/models/Event');
  const EventRegistration = require('../src/models/EventRegistration');
  const User = require('../src/models/User');
  const AttendeeProfile = require('../src/models/AttendeeProfile');

  const orgId = '69f1ae23911f85d13961e6e4'; // organizer@audoraai.com
  const myEvents = await Event.find({ organizerId: orgId }, '_id');
  const myEventIds = myEvents.map(e => e._id);
  
  console.log('My Event IDs:', myEventIds);
  
  const regs = await EventRegistration.find({ eventId: { $in: myEventIds } });
  console.log('Registrations Count:', regs.length);
  
  const attendeeIds = regs.map(r => r.userId.toString());
  console.log('Attendee IDs in registrations:', attendeeIds);

  const allProfiles = await AttendeeProfile.find({});
  console.log('Total Profiles in DB:', allProfiles.length);

  process.exit(0);
}

check().catch(err => {
  console.error(err);
  process.exit(1);
});
