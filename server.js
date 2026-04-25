const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const contactRoutes = require("./routes/contactRoutes");
const dataRoutes = require("./routes/dataRoutes");
const deviceRoutes = require("./routes/deviceRoutes");
const productRoutes = require("./routes/productRoutes");
const adminRoutes = require("./routes/adminRoutes");
const orderRoutes = require("./routes/orderRoutes");
const path = require('path');
const fs = require('fs');

const app = express();

app.use(cors());
app.use(express.json());

// In development the client will be run separately, but when deployed we serve
// the React build folder from the client directory if it exists.
const buildPath = path.join(__dirname, 'client', 'build');
if (fs.existsSync(buildPath)) {
    app.use(express.static(buildPath));
} else {
    // fallback to serving the legacy html
    app.use(express.static(path.join(__dirname)));
}

app.use("/api/auth", authRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/data", dataRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/products", productRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/orders", orderRoutes);

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => {
    console.log("✓ MongoDB connected successfully");
})
.catch(err => {
    console.error("✗ MongoDB connection error:", err.message);
    process.exit(1);
});

const PORT = process.env.PORT || 5000;

// create HTTP server + Socket.IO
const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

// Simple socket auth: verify JWT on connection
io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication error'));
    jwt.verify(token, process.env.JWT_SECRET || 'secret', (err, decoded) => {
        if (err) return next(new Error('Authentication error'));
        socket.userId = decoded.id;
        next();
    });
});

io.on('connection', (socket) => {
    console.log('Socket connected', socket.id, 'user', socket.userId);
});

// expose io on app so routes can emit
app.set('io', io);

httpServer.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
});

// Ensure root serves index.html from React build or fallback to legacy html
app.get('/', (req, res) => {
    if (fs.existsSync(path.join(buildPath, 'index.html'))) {
        res.sendFile(path.join(buildPath, 'index.html'));
    } else {
        res.sendFile(path.join(__dirname, 'agriculture-website.html'));
    }
});
