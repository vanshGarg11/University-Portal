exports.studentAuth = (req, res, next) => {
    if (!req.session.user || req.session.user.role !== "Student") {
        return res.redirect("/auth/login");
    }
    next();
};

exports.professorAuth = (req, res, next) => {
    if (!req.session.user || req.session.user.role !== "Professor") {
        return res.redirect("/auth/login");
    }
    next();
};

exports.hodAuth = (req, res, next) => {
    if (!req.session.user || req.session.user.role !== "HOD") {
        return res.redirect("/auth/login");
    }
    next();
};
