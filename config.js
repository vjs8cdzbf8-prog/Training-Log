// Public app settings. Safe to publish: the scripts only answer to your own Google sign-in (or an access code).
window.APP_CONFIG=location.hostname==="localhost"
  ?{script:location.origin+"/exec",coach:location.origin+"/coach",google:"test-client",auth:location.origin+"/fake-google"}
  :{script:"https://script.google.com/macros/s/AKfycby1TImBxW77W5_HwiZ-fkt6L05FccZoG-m6aEJEJ9k2hh4-bfTX6OhwaQ8jzpIcLpvS/exec",
    coach:"https://script.google.com/macros/s/AKfycbx3VbYJO52IE9Y6iWo2uHGvHNWH3tsMyR05clQC_FhmwrPvMf0L4wa6GHds7ut3EH_O/exec",
    google:"1037989343564-utk4vrbae4mhcbbqdtjf1camumm89ev1.apps.googleusercontent.com"};
