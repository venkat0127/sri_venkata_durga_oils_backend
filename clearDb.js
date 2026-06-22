const mongoose = require('mongoose');
const User = require('./models/User');
const Otp = require('./models/Otp');

const MONGODB_URI = "mongodb+srv://Venkat222:Venkat2006@cluster098.unglcc7.mongodb.net/sri_venkata_durga_oils?appName=Cluster098";

mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('Connected. Clearing users and OTPs...');
    await User.deleteMany({});
    await Otp.deleteMany({});
    console.log('Database cleared!');
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
