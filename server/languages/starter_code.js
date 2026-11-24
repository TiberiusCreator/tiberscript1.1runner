const STARTER_CODE = {
  tiberscript_v11: `init() = function
end

update() = function
end

draw() = function
end`
};

function starterFor(language) {
  return STARTER_CODE.tiberscript_v11;
}

module.exports = { STARTER_CODE, starterFor };
