const scores = { home: 0, guest: 0 }

function add(team, points) {
    document.getElementById(team + '-score').textContent = scores[team] += points
}
