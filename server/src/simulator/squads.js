// Fictional players. Index 0 bats in innings 1, index 1 in innings 2
export const SQUADS = [
  ['Arjun Rao', 'Kabir Sen', 'Vivaan Shah', 'Ishan Nair', 'Rohan Das', 'Dev Malhotra',
    'Yash Kulkarni', 'Aman Gill', 'Farhan Ali', 'Neil Dsouza', 'Pranav Iyer'],
  ['Aditya Bose', 'Manav Kapoor', 'Sahil Verma', 'Karan Mehta', 'Nikhil Joshi', 'Ravi Teja',
    'Imran Khan Jr', 'Tarun Bhat', 'Vikram Sethi', 'Harsh Pillai', 'Zaid Mirza'],
];

// The last five players bowl, one over each in turn
export const bowlerFor = (squad, over) => squad.slice(6)[(over - 1) % 5];
