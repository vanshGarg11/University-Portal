module.exports = function (req, res, next) {
    if (!req.session.user || req.session.user.role !== "Admin") {
        return res.redirect("/auth/login");
    }
    next();
};
